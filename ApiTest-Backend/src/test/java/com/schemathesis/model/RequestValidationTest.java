package com.schemathesis.model;

import com.schemathesis.model.api.CreateRunRequest;
import com.schemathesis.model.dto.SchemaSource;
import com.schemathesis.model.dto.TestPlanConfig;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RequestValidationTest {
    @Test
    void validationMethodDoesNotBecomePersistedJsonField() throws Exception {
        var config = new TestPlanConfig();
        config.setName("roundtrip");
        config.setSchema(new SchemaSource("url", "http://127.0.0.1/openapi.json", null));
        var mapper = new ObjectMapper();
        String stored = mapper.writeValueAsString(config);
        assertFalse(stored.contains("sourceValid"), stored);
        assertNotNull(mapper.readValue(stored, TestPlanConfig.class).getSchema());
        String older = "{\"name\":\"roundtrip\",\"schema\":{\"type\":\"url\",\"url\":\"http://127.0.0.1/openapi.json\",\"sourceValid\":true}}";
        assertNotNull(mapper.readValue(older, TestPlanConfig.class).getSchema());
    }

    @Test
    void rejectsMissingUrlAndUnsafeFileId() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            assertFalse(validator.validate(new SchemaSource("url", "", null)).isEmpty());
            assertFalse(validator.validate(new SchemaSource("file", null, "../../secret")).isEmpty());
            assertTrue(validator.validate(new SchemaSource("url", "http://127.0.0.1/openapi.json", null)).isEmpty());
        }
    }

    @Test
    void rejectsAdHocRunWithInvalidNestedConfigOrBothSources() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            var config = new TestPlanConfig();
            config.setName("invalid");
            config.setSchema(new SchemaSource("url", "", null));
            assertFalse(validator.validate(new CreateRunRequest(null, config)).isEmpty());
            assertFalse(validator.validate(new CreateRunRequest("plan-id", config)).isEmpty());
            assertFalse(validator.validate(new CreateRunRequest(null, null)).isEmpty());
        }
    }
}
