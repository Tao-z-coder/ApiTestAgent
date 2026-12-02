package com.schemathesis.controller;

import com.schemathesis.service.AiAnalysisService;
import com.schemathesis.service.AiAnalysisJobService;
import com.schemathesis.config.AiProperties;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiAnalysisController {

    private final AiAnalysisService aiAnalysisService;
    private final AiAnalysisJobService aiAnalysisJobService;
    private final AiProperties aiProperties;

    @GetMapping("/status")
    public Map<String, Object> status() {
        return Map.of("baseUrl", aiProperties.getBaseUrl(), "model", aiProperties.getModel(),
            "keyConfigured", aiProperties.getApiKey() != null && !aiProperties.getApiKey().isBlank());
    }

    @PostMapping("/jobs")
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public AiAnalysisJobService.Job startJob(@Valid @RequestBody StartJobRequest request) {
        return aiAnalysisJobService.start(request.runId(), request.caseId());
    }

    @GetMapping("/jobs/{id}")
    public AiAnalysisJobService.Job getJob(@PathVariable String id) {
        return aiAnalysisJobService.get(id);
    }

    @GetMapping("/jobs")
    public List<AiAnalysisJobService.Job> listJobs(@RequestParam String projectId) {
        return aiAnalysisJobService.listForProject(projectId);
    }

    public record StartJobRequest(@NotBlank String runId, @NotBlank String caseId) {}

    @PostMapping(value = "/analyze-failure", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter analyzeFailure(@Valid @RequestBody AnalyzeFailureRequest request) {
        log.info("[POST /api/ai/analyze-failure] model analysis requested, caseId={}", request.getTestCaseId());
        return aiAnalysisService.streamAnalysis(
                request.getMethod(),
                request.getPath(),
                request.getFailureMessage(),
                request.getTestCaseId(),
                request.getFailureType()
        );
    }

    @Data
    public static class AnalyzeFailureRequest {
        @NotBlank @Size(max = 20)
        private String method;
        @NotBlank @Size(max = 2048)
        private String path;
        @NotBlank @Size(max = 8000)
        private String failureMessage;
        private String testCaseId;
        private String failureType;
    }
}
