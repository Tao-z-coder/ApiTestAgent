package com.schemathesis.controller;

import com.schemathesis.service.ProjectStore;
import com.schemathesis.service.ReportService;
import com.schemathesis.service.RunStore;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;

/** Latest observed operation outcome from the most recent 30 project runs. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/projects/{projectId}/operation-status")
public class OperationStatusController {
    private final ProjectStore projects;
    private final RunStore runs;
    private final ReportService reports;

    public record OperationStatus(String method, String path, String status, String runId,
                                  String caseId, String startedAt) {}

    @GetMapping
    public List<OperationStatus> list(@PathVariable String projectId) {
        projects.get(projectId);
        var result = new LinkedHashMap<String, OperationStatus>();
        for (var run : runs.listRuns(projectId, null, null, null, null).stream().limit(30).toList()) {
            if (run.getStatus() == null || run.getStatus().name().equals("RUNNING") || run.getStatus().name().equals("QUEUED"))
                continue;
            for (var item : reports.getRunCases(run.getRunId(), null)) {
                String key = item.getMethod() + " " + item.getPath();
                result.putIfAbsent(key, new OperationStatus(item.getMethod(), item.getPath(), item.getStatus(),
                    run.getRunId(), item.getId(), run.getStartedAt() == null ? null : run.getStartedAt().toString()));
            }
        }
        return List.copyOf(result.values());
    }
}
