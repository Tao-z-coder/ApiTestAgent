package com.schemathesis.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Service
public class ReproduceService {
    private static final int MAX_RESPONSE_BYTES = 1024 * 1024;
    private static final Set<String> METHODS = Set.of("GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS");
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public record Request(String method, String url, Map<String, String> headers, String body) {}
    public record Result(int status, String statusText, Map<String, String> headers, String body) {}

    public Result execute(Request request) {
        if (request == null || request.method() == null || request.url() == null) {
            throw new IllegalArgumentException("Method and URL are required");
        }
        String method = request.method().toUpperCase();
        if (!METHODS.contains(method)) throw new IllegalArgumentException("Unsupported HTTP method");
        URI uri;
        try {
            uri = URI.create(request.url());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid request URL", e);
        }
        if (!Set.of("http", "https").contains(uri.getScheme()) || uri.getHost() == null) {
            throw new IllegalArgumentException("Request URL must use http or https");
        }
        HttpRequest.Builder builder = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(15));
        if (request.headers() != null) {
            request.headers().forEach((name, value) -> {
                if (name == null || value == null || name.isBlank()) throw new IllegalArgumentException("Invalid request header");
                builder.header(name, value);
            });
        }
        String body = request.body();
        builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() :
            HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
        try {
            HttpResponse<InputStream> response = client.send(builder.build(), HttpResponse.BodyHandlers.ofInputStream());
            byte[] bytes;
            try (InputStream stream = response.body()) {
                bytes = stream.readNBytes(MAX_RESPONSE_BYTES + 1);
            }
            boolean truncated = bytes.length > MAX_RESPONSE_BYTES;
            String responseBody = new String(bytes, 0, Math.min(bytes.length, MAX_RESPONSE_BYTES), StandardCharsets.UTF_8)
                + (truncated ? "\n[response truncated at 1 MiB]" : "");
            Map<String, String> responseHeaders = new LinkedHashMap<>();
            response.headers().map().forEach((name, values) -> responseHeaders.put(name, String.join(", ", values)));
            HttpStatus status = HttpStatus.resolve(response.statusCode());
            return new Result(response.statusCode(), status != null ? status.getReasonPhrase() : "",
                responseHeaders, responseBody);
        } catch (java.net.http.HttpTimeoutException e) {
            throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "Reproduction request timed out", e);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Reproduction request failed: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Reproduction request interrupted", e);
        }
    }
}
