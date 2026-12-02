package com.schemathesis.controller;

import com.schemathesis.model.api.PlanSummary;
import com.schemathesis.model.api.RunResponse;
import com.schemathesis.model.domain.Run;
import com.schemathesis.model.domain.TestPlan;
import com.schemathesis.model.dto.TestPlanConfig;
import com.schemathesis.service.ProjectPlanValidator;
import com.schemathesis.service.ProjectStore;
import com.schemathesis.service.RunStore;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/projects/{projectId}")
@RequiredArgsConstructor
public class ProjectPlanController {
    private final ProjectStore projects;
    private final ProjectPlanValidator validator;
    private final RunStore runs;

    @GetMapping("/plans")
    public List<PlanSummary> plans(@PathVariable String projectId) {
        projects.get(projectId);
        return runs.listPlans(projectId).stream().map(this::summary).toList();
    }

    @PostMapping("/plans")
    public ResponseEntity<TestPlan> create(@PathVariable String projectId,
            @Valid @RequestBody TestPlanConfig config) {
        projects.get(projectId);
        validator.validate(projectId, config.getDocumentId(), config);
        config.setProjectId(projectId);
        TestPlan plan = new TestPlan();
        plan.setProjectId(projectId);
        plan.setDocumentId(config.getDocumentId());
        plan.setName(config.getName());
        plan.setConfig(config);
        return ResponseEntity.status(HttpStatus.CREATED).body(runs.savePlan(plan));
    }

    @GetMapping("/runs")
    public List<RunResponse> runs(@PathVariable String projectId) {
        projects.get(projectId);
        return runs.listRuns(projectId, null, null, null, null).stream().map(RunResponse::from).toList();
    }

    private PlanSummary summary(TestPlan plan) {
        PlanSummary result = new PlanSummary();
        result.setPlanId(plan.getId());
        result.setProjectId(plan.getProjectId());
        result.setDocumentId(plan.getDocumentId());
        result.setName(plan.getName());
        result.setSchemaSource(plan.getSchemaSourceDisplay());
        result.setBaseUrl(plan.getConfig() != null ? plan.getConfig().getBaseUrl() : null);
        String latestId = runs.getLastRunId(plan.getId());
        if (latestId != null) {
            Run latest = runs.getRun(latestId);
            if (latest != null) {
                result.setLastRunId(latestId);
                result.setLastRunAt(latest.getStartedAt() != null ? latest.getStartedAt().toString() : null);
                result.setLastRunStatus(latest.getStatus() != null ? latest.getStatus().name().toLowerCase() : null);
                result.setLastRunDuration(latest.getDurationSeconds());
                if (latest.getStats() != null) result.setLastRunStats(new PlanSummary.RunStatsSummary(
                    latest.getStats().getPassed(), latest.getStats().getFailed(),
                    latest.getStats().getError(), latest.getStats().getSkipped()));
            }
        }
        return result;
    }
}
