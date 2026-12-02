package com.schemathesis.service;

import com.schemathesis.model.dto.TestPlanConfig;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PlanPhasePolicyTest {
    @Test
    void rejectsMultiStepPhaseBeforePlanSaveOrRun() {
        var config = new TestPlanConfig();
        config.setPhases(List.of("examples", "stateful"));
        var error = assertThrows(ResponseStatusException.class,
            () -> PlanPhasePolicy.assertSupported(config));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, error.getStatusCode());
    }

    @Test
    void omittedPhasesDoNotEnableEngineDefaultStatefulPhase() {
        var config = new TestPlanConfig();
        assertSame(config, PlanPhasePolicy.prepareForExecution(config));
        assertEquals(List.of("examples", "coverage", "fuzzing"), config.getPhases());
    }

    @Test
    void keepsExplicitSupportedPhases() {
        var config = new TestPlanConfig();
        config.setPhases(List.of("examples", "fuzzing"));
        PlanPhasePolicy.prepareForExecution(config);
        assertEquals(List.of("examples", "fuzzing"), config.getPhases());
    }
}
