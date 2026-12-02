package com.schemathesis.service;

import com.schemathesis.model.domain.Run;
import com.schemathesis.model.domain.RunCaseResult;
import com.schemathesis.model.domain.TestPlan;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/** Project-scoped defect records linked to immutable report evidence and later runs. */
@Service
@RequiredArgsConstructor
public class DefectService {
    private static final Pattern CHECK_CODE = Pattern.compile("ST\\d{3}");
    private static final Set<String> STATUSES = Set.of("open", "investigating", "resolved", "verified", "reopened");
    private static final Set<String> SEVERITIES = Set.of("low", "medium", "high", "critical");
    private final JdbcTemplate jdbc;
    private final RunStore runStore;
    private final ReportService reportService;
    private final SchemathesisCliRunner cliRunner;
    private final EnvironmentRuntimeResolver environmentResolver;

    public record Occurrence(String id, String runId, String caseId, String createdAt) {}
    public record Defect(String id, String projectId, String planId, String runId, String caseId,
                         String fingerprint, String title, String severity, String status,
                         String failureSummary, String latestRunId, String createdAt,
                         String updatedAt, List<Occurrence> occurrences) {}

    public Defect save(String projectId, String runId, String caseId) {
        Run run = runStore.getRun(runId);
        if (run == null || !projectId.equals(run.getProjectId()))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Run not found in project");
        RunCaseResult evidence = reportService.getRunCases(runId, null).stream()
            .filter(item -> item.getId().equals(caseId))
            .filter(item -> "failed".equals(item.getStatus()) || "error".equals(item.getStatus()))
            .findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Failed case not found in report"));
        String fingerprint = fingerprint(evidence);
        String code = CHECK_CODE.matcher(evidence.getFailureMessage() == null ? "" : evidence.getFailureMessage())
            .results().map(match -> match.group()).distinct().sorted().findFirst().orElse("Failure");
        String title = evidence.getMethod() + " " + evidence.getPath() + " · " + code;
        if (title.length() > 255) title = title.substring(0, 255);
        String summary = AiAnalysisService.sanitizePrompt(evidence.getFailureMessage());
        if (summary.length() > 3000) summary = summary.substring(0, 3000);
        Timestamp now = Timestamp.from(Instant.now());
        int insertedDefect = jdbc.update("INSERT INTO defect (id,project_id,plan_id,run_id,case_id,fingerprint,title,severity,status," +
                "failure_summary,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) " +
                "ON DUPLICATE KEY UPDATE updated_at=VALUES(updated_at)",
            UUID.randomUUID().toString(), projectId, run.getPlanId(), runId, caseId,
            fingerprint, title, "medium", "open", summary, now, now);
        String id = jdbc.queryForObject("SELECT id FROM defect WHERE project_id=? AND fingerprint=?",
            String.class, projectId, fingerprint);
        int newOccurrence = jdbc.update("INSERT IGNORE INTO defect_occurrence (id,defect_id,run_id,case_id,created_at) VALUES (?,?,?,?,?)",
            UUID.randomUUID().toString(), id, runId, caseId, now);
        if (newOccurrence > 0 && insertedDefect != 1) {
            jdbc.update("UPDATE defect SET status=CASE WHEN status IN ('verified','resolved') THEN 'reopened' ELSE status END, " +
                "latest_run_id=?, updated_at=? WHERE id=?", runId, now, id);
        }
        return get(id);
    }

    public Defect get(String id) {
        List<Defect> rows = jdbc.query("SELECT * FROM defect WHERE id=?", (rs, index) -> map(rs), id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Defect not found");
        return rows.get(0);
    }

    public List<Defect> list(String projectId) {
        return jdbc.query("SELECT * FROM defect WHERE project_id=? ORDER BY updated_at DESC LIMIT 200",
            (rs, index) -> map(rs), projectId);
    }

    public Defect update(String id, String status, String severity) {
        Defect current = get(id);
        String nextStatus = status == null ? current.status() : status;
        String nextSeverity = severity == null ? current.severity() : severity;
        if (!STATUSES.contains(nextStatus) || !SEVERITIES.contains(nextSeverity))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid defect status or severity");
        if ("verified".equals(nextStatus) && !"verified".equals(current.status()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Use a completed retest to verify a defect");
        jdbc.update("UPDATE defect SET status=?, severity=?, updated_at=? WHERE id=?",
            nextStatus, nextSeverity, Timestamp.from(Instant.now()), id);
        return get(id);
    }

    public Run retest(String id) {
        Defect defect = get(id);
        TestPlan plan = runStore.getPlan(defect.planId()).orElseThrow(() ->
            new ResponseStatusException(HttpStatus.CONFLICT, "Original plan was deleted"));
        if (!defect.projectId().equals(plan.getProjectId()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Plan project changed");
        var effective = PlanPhasePolicy.prepareForExecution(
            environmentResolver.resolve(plan.getProjectId(), plan.getConfig()));
        Run run = runStore.createRun(plan.getId(), plan.getName(), plan.getProjectId(), effective);
        cliRunner.startRunAsync(run.getRunId(), plan.getId(), plan.getName(), effective);
        jdbc.update("UPDATE defect SET latest_run_id=?, updated_at=? WHERE id=?",
            run.getRunId(), Timestamp.from(Instant.now()), id);
        return run;
    }

    public Defect verify(String id, String runId) {
        Defect defect = get(id);
        Run run = runStore.getRun(runId);
        if (run == null || !defect.projectId().equals(run.getProjectId()) ||
            !defect.planId().equals(run.getPlanId()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Run must belong to the original plan and project");
        if (run.getStatus() == null || !(run.getStatus().name().equals("PASSED") || run.getStatus().name().equals("FAILED")))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Run must finish successfully before verification");
        Timestamp latestFailureStart = jdbc.queryForObject(
            "SELECT MAX(r.started_at) FROM defect_occurrence o JOIN run r ON r.run_id=o.run_id WHERE o.defect_id=?",
            Timestamp.class, id);
        if (run.getStartedAt() == null || latestFailureStart == null ||
            !run.getStartedAt().isAfter(latestFailureStart.toInstant()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Verification run must follow the latest failure");
        List<RunCaseResult> cases = reportService.getRunCases(runId, null);
        RunCaseResult original = reportService.getRunCases(defect.runId(), null).stream()
            .filter(item -> item.getId().equals(defect.caseId())).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Original report evidence missing"));
        if (cases.stream().noneMatch(item -> original.getMethod().equals(item.getMethod()) &&
                original.getPath().equals(item.getPath())))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Retest did not execute the affected operation");
        List<RunCaseResult> repeated = cases.stream()
            .filter(item -> "failed".equals(item.getStatus()) || "error".equals(item.getStatus()))
            .filter(item -> fingerprint(item).equals(defect.fingerprint()))
            .toList();
        String next = repeated.isEmpty() ? "verified" : "reopened";
        Timestamp now = Timestamp.from(Instant.now());
        for (RunCaseResult item : repeated)
            jdbc.update("INSERT IGNORE INTO defect_occurrence (id,defect_id,run_id,case_id,created_at) VALUES (?,?,?,?,?)",
                UUID.randomUUID().toString(), id, runId, item.getId(), now);
        jdbc.update("UPDATE defect SET status=?, latest_run_id=?, updated_at=? WHERE id=?", next, runId, now, id);
        return get(id);
    }

    private String fingerprint(RunCaseResult item) {
        String message = item.getFailureMessage() == null ? "" : item.getFailureMessage();
        String codes = CHECK_CODE.matcher(message).results().map(match -> match.group())
            .distinct().sorted().reduce((a, b) -> a + "," + b).orElse("");
        String signature = item.getMethod() + " " + item.getPath() + "|" +
            (codes.isBlank() ? item.getStatus() + "|" + item.getCheck() : codes);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(signature.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) { throw new IllegalStateException("SHA-256 unavailable", e); }
    }

    private Defect map(java.sql.ResultSet rs) throws java.sql.SQLException {
        String id = rs.getString("id");
        List<Occurrence> occurrences = jdbc.query("SELECT * FROM defect_occurrence WHERE defect_id=? ORDER BY created_at DESC",
            (row, index) -> new Occurrence(row.getString("id"), row.getString("run_id"), row.getString("case_id"),
                row.getTimestamp("created_at").toInstant().toString()), id);
        return new Defect(id, rs.getString("project_id"), rs.getString("plan_id"), rs.getString("run_id"),
            rs.getString("case_id"), rs.getString("fingerprint"), rs.getString("title"),
            rs.getString("severity"), rs.getString("status"), rs.getString("failure_summary"),
            rs.getString("latest_run_id"), rs.getTimestamp("created_at").toInstant().toString(),
            rs.getTimestamp("updated_at").toInstant().toString(), occurrences);
    }
}
