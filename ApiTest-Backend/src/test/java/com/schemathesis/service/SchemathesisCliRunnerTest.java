package com.schemathesis.service;

import com.schemathesis.config.SchemathesisProperties;
import com.schemathesis.model.domain.RunStats;
import com.schemathesis.model.domain.RunStatus;
import com.schemathesis.model.dto.*;
import org.junit.jupiter.api.Test;

import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class SchemathesisCliRunnerTest {
    @Test
    void forwardsConfiguredGenerationPhasesAndOperationFilters() {
        var properties = new SchemathesisProperties();
        properties.setCliCommand("/usr/bin/st");
        var runner = new SchemathesisCliRunner(properties, null, null);
        var config = new TestPlanConfig();
        config.setSchema(new SchemaSource("url", "http://127.0.0.1:19090/openapi.json", null));
        config.setPhases(List.of("examples", "fuzzing"));
        var generation = new GenerationConfig();
        generation.setMode("negative");
        generation.setMaxExamples(7);
        config.setGeneration(generation);
        var filters = new FilterConfig();
        filters.setIncludeOperationId(List.of("getItem", "createItem"));
        config.setFilters(filters);

        var command = runner.buildCommand(config, Path.of("/tmp/report-1"));
        assertEquals("examples,fuzzing", command.get(command.indexOf("--phases") + 1));
        assertEquals("negative", command.get(command.indexOf("--mode") + 1));
        assertEquals("7", command.get(command.indexOf("--max-examples") + 1));
        assertEquals(2, command.stream().filter("--include-operation-id"::equals).count());
        assertTrue(command.contains("getItem"));
        assertTrue(command.contains("createItem"));
        assertEquals("/tmp/report-1/junit.xml", command.get(command.indexOf("--report-junit-path") + 1));
    }

    @Test
    void marksAssertionFailureAsFailedAndCliFailureAsError() {
        assertEquals(RunStatus.FAILED,
            SchemathesisCliRunner.determineStatus(1, new RunStats(2, 1, 1, 0, 0), true));
        assertEquals(RunStatus.ERROR,
            SchemathesisCliRunner.determineStatus(1, new RunStats(0, 0, 0, 0, 0), false));
        assertEquals(RunStatus.PASSED,
            SchemathesisCliRunner.determineStatus(0, new RunStats(1, 1, 0, 0, 0), true));
    }
}
