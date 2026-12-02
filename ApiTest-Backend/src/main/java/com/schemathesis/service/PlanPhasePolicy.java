package com.schemathesis.service;

import com.schemathesis.model.dto.TestPlanConfig;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Keep multi-step execution unavailable until step-level reporting and replay are implemented. */
public final class PlanPhasePolicy {
    private static final List<String> SUPPORTED_DEFAULT_PHASES = List.of("examples", "coverage", "fuzzing");

    private PlanPhasePolicy() {}

    public static void assertSupported(TestPlanConfig config) {
        if (config != null && config.getPhases() != null && config.getPhases().stream()
            .anyMatch(phase -> "stateful".equalsIgnoreCase(phase)))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Stateful testing is unavailable until step-level reports and safe replay are supported");
    }

    public static TestPlanConfig prepareForExecution(TestPlanConfig config) {
        assertSupported(config);
        if (config != null && (config.getPhases() == null || config.getPhases().isEmpty()))
            config.setPhases(SUPPORTED_DEFAULT_PHASES);
        return config;
    }
}
