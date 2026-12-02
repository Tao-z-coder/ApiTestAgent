package com.schemathesis.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class JUnitReportParserTest {
    @TempDir Path tempDir;

    @Test
    void doesNotExpandExternalEntitiesFromReport() throws Exception {
        Path secret = tempDir.resolve("secret.txt");
        Files.writeString(secret, "XXE_SENTINEL_SECRET");
        Path report = tempDir.resolve("malicious-junit.xml");
        Files.writeString(report, "<!DOCTYPE testsuites [<!ENTITY leak SYSTEM \"" + secret.toUri() + "\">]>"
            + "<testsuites><testsuite><testcase name=\"GET /x\"><failure>&leak;</failure></testcase></testsuite></testsuites>");
        var parsed = new JUnitReportParser().parseCases(report);
        assertTrue(parsed.isEmpty() || !parsed.get(0).getFailureMessage().contains("XXE_SENTINEL_SECRET"));
    }

    @Test
    void exposesFailureBodyCaseIdAndReproductionCommand() throws Exception {
        Path report = tempDir.resolve("junit.xml");
        Files.writeString(report, """
            <testsuites tests="1" failures="1" errors="0" skipped="0">
              <testsuite tests="1" failures="1" errors="0" skipped="0">
                <testcase name="GET /buggy/{id}" time="0.1">
                  <failure type="failure" message="ST101, ST103">1. Test Case ID: VnL23b

            - ST101 Server error
            Received: 500
            Response: {"error":"deliberate fixture failure"}
            Reproduce with:
              curl -X GET http://127.0.0.1:19090/buggy/3</failure>
                </testcase>
              </testsuite>
            </testsuites>
            """);

        var result = new JUnitReportParser().parseCases(report).get(0);
        assertEquals("failed", result.getStatus());
        assertTrue(result.getFailureMessage().contains("Received: 500"));
        assertTrue(result.getFailureMessage().contains("deliberate fixture failure"));
        assertEquals("VnL23b", result.getTestCaseIds().get(0));
        assertTrue(result.getFailureMessage().contains("curl -X GET"));
        assertEquals(result.getId(), new JUnitReportParser().parseCases(report).get(0).getId(),
            "A failure must keep the same ID across refreshes so reports and AI jobs can link to it");
    }
}
