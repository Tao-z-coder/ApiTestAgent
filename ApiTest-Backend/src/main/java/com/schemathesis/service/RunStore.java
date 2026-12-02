package com.schemathesis.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.schemathesis.entity.RunEntity;
import com.schemathesis.entity.TestPlanEntity;
import com.schemathesis.mapper.RunMapper;
import com.schemathesis.mapper.TestPlanMapper;
import com.schemathesis.model.domain.Run;
import com.schemathesis.model.domain.RunStats;
import com.schemathesis.model.domain.RunStatus;
import com.schemathesis.model.domain.TestPlan;
import com.schemathesis.model.dto.TestPlanConfig;
import com.schemathesis.config.SchemaEvolution;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;
import java.util.function.Consumer;

@Component
public class RunStore {

    private final TestPlanMapper testPlanMapper;
    private final RunMapper runMapper;
    private final ObjectMapper objectMapper;

    public RunStore(TestPlanMapper testPlanMapper, RunMapper runMapper, ObjectMapper objectMapper) {
        this.testPlanMapper = testPlanMapper;
        this.runMapper = runMapper;
        this.objectMapper = objectMapper;
    }

    public TestPlan savePlan(TestPlan plan) {
        Instant now = Instant.now();
        boolean isNew = plan.getId() == null || plan.getId().isBlank();
        if (isNew) {
            plan.setId(UUID.randomUUID().toString());
            plan.setCreatedAt(now);
        }
        if (plan.getProjectId() == null) plan.setProjectId(SchemaEvolution.LEGACY_PROJECT_ID);
        plan.setUpdatedAt(now);

        TestPlanEntity entity = TestPlanEntity.fromTestPlan(plan);
        if (isNew) {
            testPlanMapper.insert(entity);
        } else {
            testPlanMapper.updateById(entity);
        }
        return plan;
    }

    public Optional<TestPlan> getPlan(String id) {
        TestPlanEntity entity = testPlanMapper.selectById(id);
        return Optional.ofNullable(entity).map(TestPlanEntity::toTestPlan);
    }

    public List<TestPlan> listPlans() {
        return listPlans(null);
    }

    public List<TestPlan> listPlans(String projectId) {
        QueryWrapper<TestPlanEntity> query = new QueryWrapper<>();
        if (projectId != null && !projectId.isBlank()) query.eq("project_id", projectId);
        return testPlanMapper.selectList(query)
                .stream()
                .map(TestPlanEntity::toTestPlan)
                .toList();
    }

    public void deletePlan(String id) {
        testPlanMapper.deleteById(id);
    }

    public Run createRun(String planId, String planName) {
        return createRun(planId, planName, SchemaEvolution.LEGACY_PROJECT_ID, null);
    }

    public Run createRun(String planId, String planName, String projectId, TestPlanConfig config) {
        return createRun(planId, planName, projectId, config, null);
    }

    public Run createRun(String planId, String planName, String projectId, TestPlanConfig config, String idempotencyKey) {
        String runId = UUID.randomUUID().toString();
        Run run = new Run();
        run.setRunId(runId);
        run.setPlanId(planId);
        run.setPlanName(planName);
        run.setProjectId(projectId == null ? SchemaEvolution.LEGACY_PROJECT_ID : projectId);
        run.setIdempotencyKey(idempotencyKey);
        run.setConfigSnapshot(redactedSnapshot(config));
        run.setGeneratedCases(0);
        run.setStatus(RunStatus.QUEUED);
        run.setStartedAt(Instant.now());
        run.setStats(new RunStats(0, 0, 0, 0, 0));

        runMapper.insert(RunEntity.fromRun(run));
        return run;
    }

    public Run getRunByIdempotencyKey(String projectId, String key) {
        QueryWrapper<RunEntity> query = new QueryWrapper<>();
        query.eq("project_id", projectId).eq("idempotency_key", key);
        RunEntity entity = runMapper.selectOne(query);
        return entity == null ? null : entity.toRun();
    }

    private TestPlanConfig redactedSnapshot(TestPlanConfig config) {
        if (config == null) return null;
        TestPlanConfig snapshot = objectMapper.convertValue(config, TestPlanConfig.class);
        if (snapshot.getNetwork() != null) {
            if (snapshot.getNetwork().getHeaders() != null) {
                snapshot.getNetwork().getHeaders().forEach(header -> {
                    if (header.getValue() != null && !header.getValue().isBlank()) header.setValue("[REDACTED]");
                });
            }
            if (snapshot.getNetwork().getAuth() != null) snapshot.getNetwork().setAuth("[REDACTED]");
        }
        return snapshot;
    }

    public Run getRun(String runId) {
        RunEntity entity = runMapper.selectById(runId);
        return entity != null ? entity.toRun() : null;
    }

    public void updateRun(String runId, Consumer<Run> updater) {
        RunEntity entity = runMapper.selectById(runId);
        if (entity != null) {
            Run run = entity.toRun();
            updater.accept(run);
            runMapper.updateById(RunEntity.fromRun(run));
        }
    }

    public List<Run> listRuns(String planId, String status, Instant from, Instant to) {
        return listRuns(null, planId, status, from, to);
    }

    public List<Run> listRuns(String projectId, String planId, String status, Instant from, Instant to) {
        QueryWrapper<RunEntity> qw = new QueryWrapper<>();
        if (projectId != null && !projectId.isBlank()) qw.eq("project_id", projectId);
        if (planId != null && !planId.isBlank()) {
            qw.eq("plan_id", planId);
        }
        if (status != null && !status.isBlank()) {
            qw.eq("status", status.toUpperCase());
        }
        if (from != null) {
            qw.ge("started_at", from);
        }
        if (to != null) {
            qw.le("started_at", to);
        }
        qw.orderByDesc("started_at");

        return runMapper.selectList(qw)
                .stream()
                .map(RunEntity::toRun)
                .toList();
    }

    public String getLastRunId(String planId) {
        return runMapper.selectLatestRunIdByPlanId(planId);
    }

    public int markInterruptedRuns() {
        QueryWrapper<RunEntity> query = new QueryWrapper<>();
        query.in("status", RunStatus.QUEUED.name(), RunStatus.RUNNING.name());
        List<RunEntity> interrupted = runMapper.selectList(query);
        Instant now = Instant.now();
        for (RunEntity entity : interrupted) {
            Run run = entity.toRun();
            run.setStatus(RunStatus.ERROR);
            run.setFinishedAt(now);
            if (run.getStartedAt() != null) {
                run.setDurationSeconds((double) (now.toEpochMilli() - run.getStartedAt().toEpochMilli()) / 1000);
            }
            String tail = run.getLogTail();
            run.setLogTail((tail == null || tail.isBlank() ? "" : tail + "\n")
                + "Backend restarted before run completed; execution was interrupted.");
            runMapper.updateById(RunEntity.fromRun(run));
        }
        return interrupted.size();
    }
}
