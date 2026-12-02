package com.schemathesis.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class AiAnalysisServiceTest {
    @Test
    void removesBearerAndApiKeysFromModelPrompt() {
        String original = "Request headers: Authorization: Bearer eyJabc.def.sig\n" +
            "X-API-Key: private-token\nprovider sk-examplesecret\nST101 Server error";
        String sanitized = AiAnalysisService.sanitizePrompt(original);
        assertFalse(sanitized.contains("eyJabc.def.sig"));
        assertFalse(sanitized.contains("private-token"));
        assertFalse(sanitized.contains("sk-examplesecret"));
        assertTrue(sanitized.contains("ST101 Server error"));
        assertTrue(sanitized.contains("[REDACTED]"));
    }
}
