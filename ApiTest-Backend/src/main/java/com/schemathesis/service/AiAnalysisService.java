package com.schemathesis.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.schemathesis.config.AiProperties;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
@Slf4j
@RequiredArgsConstructor
public class AiAnalysisService {
    private final AiProperties properties;
    private final ObjectMapper mapper;
    private final ExecutorService executor = Executors.newFixedThreadPool(3);
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    private static final String SYSTEM_PROMPT = """
        你是 API 测试结果分析助手。只根据提供的确定性测试证据分析，不把模型推测当成已证实根因。
        使用中文 Markdown，依次给出：测试证据、可能原因（明确标为推断）、影响、可执行的排查/修复建议、复测方法。
        如果证据不足，明确说明缺失信息。不要输出凭据、令牌或任何可用于鉴权的值。
        """;

    public SseEmitter streamAnalysis(String method, String path, String failureMessage,
                                     String testCaseId, String failureType) {
        if (properties.getApiKey() == null || properties.getApiKey().isBlank())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI_API_KEY is not configured");
        SseEmitter emitter = new SseEmitter(120_000L);
        executor.execute(() -> sendStream(emitter, method, path, failureMessage, testCaseId, failureType));
        return emitter;
    }

    /** A bounded provider call for persisted, report-linked analysis jobs. */
    public String analyzeOnce(String method, String path, String failureMessage,
                              String testCaseId, String failureType) throws Exception {
        if (properties.getApiKey() == null || properties.getApiKey().isBlank())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI_API_KEY is not configured");
        String body = mapper.writeValueAsString(Map.of(
            "model", properties.getModel(),
            "messages", java.util.List.of(
                Map.of("role", "system", "content", SYSTEM_PROMPT),
                Map.of("role", "user", "content", buildUserPrompt(method, path, failureMessage, testCaseId, failureType))),
            "stream", false,
            "max_tokens", properties.getMaxTokens(),
            "temperature", properties.getTemperature()));
        String base = properties.getBaseUrl().replaceAll("/+$", "");
        HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/chat/completions"))
            .header("Authorization", "Bearer " + properties.getApiKey())
            .header("Content-Type", "application/json")
            .timeout(Duration.ofSeconds(90))
            .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
            .build();
        HttpResponse<String> response = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                response = client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            } catch (IOException e) {
                if (attempt == 0) { Thread.sleep(500); continue; }
                throw e;
            }
            if (attempt == 0 && (response.statusCode() == 429 || response.statusCode() >= 500)) {
                Thread.sleep(500);
                continue;
            }
            break;
        }
        if (response == null) throw new IOException("AI provider returned no response");
        if (response.statusCode() != 200) {
            log.warn("AI provider failed: status={} model={}", response.statusCode(), properties.getModel());
            throw new IOException("AI 服务返回 HTTP " + response.statusCode() +
                "：" + parseProviderError(response.body()));
        }
        JsonNode root = mapper.readTree(response.body());
        String content = root.at("/choices/0/message/content").asText("");
        if (content.isBlank()) throw new IOException("AI 服务没有返回可展示的分析内容");
        return sanitizePrompt(content);
    }

    private void sendStream(SseEmitter emitter, String method, String path, String failureMessage,
                            String testCaseId, String failureType) {
        try {
            String userPrompt = buildUserPrompt(method, path, failureMessage, testCaseId, failureType);
            String body = mapper.writeValueAsString(Map.of(
                "model", properties.getModel(),
                "messages", java.util.List.of(
                    Map.of("role", "system", "content", SYSTEM_PROMPT),
                    Map.of("role", "user", "content", userPrompt)),
                "stream", true,
                "max_tokens", properties.getMaxTokens(),
                "temperature", properties.getTemperature()));
            String base = properties.getBaseUrl().replaceAll("/+$", "");
            HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/chat/completions"))
                .header("Authorization", "Bearer " + properties.getApiKey())
                .header("Content-Type", "application/json")
                .header("Accept", "text/event-stream")
                .timeout(Duration.ofSeconds(90))
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                .build();
            HttpResponse<InputStream> response = null;
            for (int attempt = 0; attempt < 2; attempt++) {
                try {
                    response = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
                } catch (IOException e) {
                    if (attempt == 0) { Thread.sleep(500); continue; }
                    throw e;
                }
                if (attempt == 0 && (response.statusCode() == 429 || response.statusCode() >= 500)) {
                    response.body().close();
                    Thread.sleep(500);
                    continue;
                }
                break;
            }
            if (response == null) throw new IOException("AI provider returned no response");
            if (response.statusCode() != 200) {
                String providerError;
                try (InputStream stream = response.body()) {
                    providerError = new String(stream.readNBytes(1500), StandardCharsets.UTF_8);
                }
                String reason = parseProviderError(providerError);
                log.warn("AI provider failed: status={} model={}", response.statusCode(), properties.getModel());
                sendError(emitter, "AI 服务返回 HTTP " + response.statusCode() + (reason.isBlank() ? "" : "：" + reason));
                return;
            }
            boolean emitted = false;
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (!line.startsWith("data:")) continue;
                    String data = line.substring(5).trim();
                    if ("[DONE]".equals(data)) {
                        emitter.send(SseEmitter.event().name("done").data("{}"));
                        emitter.complete();
                        return;
                    }
                    if (data.isBlank()) continue;
                    try {
                        JsonNode node = mapper.readTree(data);
                        if (node.has("error")) {
                            sendError(emitter, "AI 服务流式响应异常：" + sanitizePrompt(node.path("error").toString()));
                            return;
                        }
                        JsonNode content = node.at("/choices/0/delta/content");
                        if (!content.isMissingNode() && !content.isNull() && !content.asText().isEmpty()) {
                            emitter.send(SseEmitter.event().name("chunk")
                                .data(mapper.writeValueAsString(Map.of("content", content.asText()))));
                            emitted = true;
                        }
                    } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) {
                        log.debug("Skipped malformed AI SSE data line");
                    }
                }
            }
            if (!emitted) sendError(emitter, "AI 服务没有返回可展示的分析内容");
            else { emitter.send(SseEmitter.event().name("done").data("{}")); emitter.complete(); }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            sendError(emitter, "AI 分析已中断");
        } catch (Exception e) {
            log.warn("AI analysis failed: {}", e.getClass().getSimpleName());
            sendError(emitter, "AI 分析失败：" + sanitizePrompt(e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
        }
    }

    private void sendError(SseEmitter emitter, String message) {
        try {
            emitter.send(SseEmitter.event().name("error")
                .data(mapper.writeValueAsString(Map.of("error", sanitizePrompt(message)))));
            emitter.complete();
        } catch (Exception ignored) {
            emitter.complete();
        }
    }

    private String parseProviderError(String raw) {
        try {
            JsonNode node = mapper.readTree(raw);
            String message = node.at("/error/message").asText("");
            String safe = sanitizePrompt(message);
            return safe.substring(0, Math.min(250, safe.length()));
        } catch (Exception ignored) {
            return "";
        }
    }

    private String buildUserPrompt(String method, String path, String failureMessage,
                                   String testCaseId, String failureType) {
        String evidence = failureMessage == null ? "(无详细信息)" : failureMessage;
        if (evidence.length() > 8000) evidence = evidence.substring(0, 8000);
        return sanitizePrompt("接口：" + method + " " + path + "\nCase ID：" +
            (testCaseId == null ? "—" : testCaseId) + "\n失败类型：" +
            (failureType == null ? "failure" : failureType) + "\n测试证据：\n" + evidence);
    }

    static String sanitizePrompt(String text) {
        if (text == null) return "";
        String result = text.replaceAll("(?i)(authorization\\s*:\\s*bearer\\s+)[^\\s'\"`]+", "$1[REDACTED]");
        result = result.replaceAll("(?i)((?:x-api-key|api-key|proxy-authorization|cookie|set-cookie)\\s*:\\s*)[^\\r\\n]+", "$1[REDACTED]");
        result = result.replaceAll("(?i)\\bsk-[A-Za-z0-9_-]{8,}\\b", "[REDACTED]");
        result = result.replaceAll("\\beyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\b", "[REDACTED]");
        result = result.replaceAll("(?i)([?&](?:token|api_key|access_token)=)[^&\\s]+", "$1[REDACTED]");
        return result;
    }

    @PreDestroy
    public void shutdown() { executor.shutdownNow(); }
}
