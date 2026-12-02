package com.schemathesis.service;

import com.schemathesis.config.AiProperties;
import com.schemathesis.model.domain.Run;
import com.schemathesis.model.domain.RunCaseResult;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Independent AI jobs always start from a persisted failed report case. */
@Service
@RequiredArgsConstructor
@Slf4j
public class AiAnalysisJobService {
    private final JdbcTemplate jdbc;
    private final RunStore runStore;
    private final ReportService reportService;
    private final AiAnalysisService analyzer;
    private final AiProperties properties;
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(2, 2, 0L,
        TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(32));

    public record Job(String id, String runId, String caseId, String status, String model,
                      String resultMarkdown, String errorMessage, String createdAt, String finishedAt) {}

    @PostConstruct
    public void recoverInterruptedJobs() {
        int count = jdbc.update("UPDATE ai_analysis SET status='error', error_message=?, finished_at=? " +
                "WHERE status IN ('queued', 'running')",
            "服务重启，分析任务中断；可重新分析", Timestamp.from(Instant.now()));
        if (count > 0) log.warn("Marked {} interrupted AI jobs as errors", count);
    }

    public Job start(String runId, String caseId) {
        if (properties.getApiKey() == null || properties.getApiKey().isBlank())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI_API_KEY is not configured");
        Run run = runStore.getRun(runId);
        if (run == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Run not found");
        RunCaseResult evidence = reportService.getRunCases(runId, null).stream()
            .filter(item -> item.getId().equals(caseId))
            .filter(item -> "failed".equals(item.getStatus()) || "error".equals(item.getStatus()))
            .findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Failed report case not found"));
        String id = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO ai_analysis (id,run_id,case_id,status,model,created_at) VALUES (?,?,?,?,?,?)",
            id, runId, caseId, "queued", properties.getModel(), Timestamp.from(Instant.now()));
        try {
            executor.execute(() -> runJob(id, evidence));
        } catch (java.util.concurrent.RejectedExecutionException e) {
            fail(id, "AI 分析队列已满，请稍后重试");
        }
        return get(id);
    }

    public Job get(String id) {
        var jobs = jdbc.query("SELECT * FROM ai_analysis WHERE id=?", (rs, rowNum) -> new Job(
            rs.getString("id"), rs.getString("run_id"), rs.getString("case_id"),
            rs.getString("status"), rs.getString("model"), rs.getString("result_markdown"),
            rs.getString("error_message"), rs.getTimestamp("created_at").toInstant().toString(),
            rs.getTimestamp("finished_at") == null ? null : rs.getTimestamp("finished_at").toInstant().toString()), id);
        if (jobs.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "AI analysis job not found");
        return jobs.get(0);
    }

    public List<Job> listForProject(String projectId) {
        return jdbc.query("SELECT a.* FROM ai_analysis a JOIN run r ON r.run_id=a.run_id " +
            "WHERE r.project_id=? ORDER BY a.created_at DESC LIMIT 100", (rs, rowNum) -> new Job(
            rs.getString("id"), rs.getString("run_id"), rs.getString("case_id"),
            rs.getString("status"), rs.getString("model"), rs.getString("result_markdown"),
            rs.getString("error_message"), rs.getTimestamp("created_at").toInstant().toString(),
            rs.getTimestamp("finished_at") == null ? null : rs.getTimestamp("finished_at").toInstant().toString()), projectId);
    }

    private void runJob(String id, RunCaseResult evidence) {
        jdbc.update("UPDATE ai_analysis SET status='running' WHERE id=?", id);
        try {
            String caseIds = evidence.getTestCaseIds() == null ? "" : String.join(", ", evidence.getTestCaseIds());
            String result = analyzer.analyzeOnce(evidence.getMethod(), evidence.getPath(),
                evidence.getFailureMessage(), caseIds, evidence.getCheck());
            jdbc.update("UPDATE ai_analysis SET status='completed',result_markdown=?,finished_at=? WHERE id=?",
                result, Timestamp.from(Instant.now()), id);
            log.info("AI analysis completed: jobId={} run case={}", id, evidence.getId());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            fail(id, "AI 分析已中断");
        } catch (Exception e) {
            log.warn("AI analysis job failed: jobId={} type={}", id, e.getClass().getSimpleName());
            fail(id, AiAnalysisService.sanitizePrompt(e.getMessage() == null ? "AI 分析失败" : e.getMessage()));
        }
    }

    private void fail(String id, String message) {
        jdbc.update("UPDATE ai_analysis SET status='error',error_message=?,finished_at=? WHERE id=?",
            message.substring(0, Math.min(500, message.length())), Timestamp.from(Instant.now()), id);
    }

    @PreDestroy
    public void shutdown() { executor.shutdownNow(); }
}
