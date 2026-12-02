package com.schemathesis.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import com.schemathesis.config.SchemathesisProperties;
import com.schemathesis.model.api.ApiOperationDto;
import com.schemathesis.model.api.ApiParameterDto;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;

@Service
@RequiredArgsConstructor
public class SchemaService {
    private static final int MAX_BYTES = 5 * 1024 * 1024;
    private static final Set<String> METHODS = Set.of("get", "post", "put", "patch", "delete", "head", "options", "trace");
    private final ObjectMapper jsonMapper;
    private final SchemathesisProperties properties;
    private final ObjectMapper yamlMapper = new ObjectMapper(new YAMLFactory());

    public record UploadResult(String fileId, String fileName) {}

    public UploadResult upload(MultipartFile file) throws IOException {
        String name = file.getOriginalFilename();
        if (name == null || !name.matches("(?i).+\\.(json|yaml|yml)")) {
            throw new IllegalArgumentException("Only .json, .yaml and .yml files are supported");
        }
        if (file.isEmpty() || file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Schema file must be 1 byte to 5 MiB");
        }
        return storeSchemaBytes(file.getBytes(), name);
    }

    public UploadResult storeSchemaBytes(byte[] bytes, String name) throws IOException {
        if (name == null || !name.matches("(?i).+\\.(json|yaml|yml)"))
            throw new IllegalArgumentException("Only .json, .yaml and .yml files are supported");
        parseOperations(bytes, name);
        String extension = name.substring(name.lastIndexOf('.')).toLowerCase(Locale.ROOT);
        String fileId = UUID.randomUUID() + extension;
        Files.createDirectories(Path.of(properties.getUploadDir()));
        Files.write(resolveUpload(fileId), bytes);
        return new UploadResult(fileId, name);
    }

    public Path resolveUpload(String fileId) {
        if (fileId == null || !fileId.matches("[0-9a-fA-F-]{36}\\.(json|yaml|yml)")) {
            throw new IllegalArgumentException("Invalid schema file ID");
        }
        return Path.of(properties.getUploadDir()).toAbsolutePath().resolve(fileId);
    }

    public List<ApiOperationDto> getOperations(String fileId) throws IOException {
        Path path = resolveUpload(fileId);
        if (!Files.isRegularFile(path)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Schema file not found");
        return parseOperations(Files.readAllBytes(path), fileId);
    }

    public List<ApiOperationDto> getOperationsFromUrl(String location) throws IOException, InterruptedException {
        return parseOperations(fetchSchemaBytes(location), URI.create(location).getPath());
    }

    public byte[] fetchSchemaBytes(String location) throws IOException, InterruptedException {
        URI uri;
        try {
            uri = URI.create(location);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Invalid schema URL", e);
        }
        if (!Set.of("http", "https").contains(uri.getScheme()) || uri.getHost() == null) {
            throw new IllegalArgumentException("Schema URL must use http or https");
        }
        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        HttpRequest request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(10)).GET().build();
        try {
            HttpResponse<InputStream> response = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream body = response.body()) {
                if (response.statusCode() < 200 || response.statusCode() >= 300) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Schema URL returned HTTP " + response.statusCode());
                }
                byte[] bytes = body.readNBytes(MAX_BYTES + 1);
                if (bytes.length > MAX_BYTES) throw new IllegalArgumentException("Schema must be at most 5 MiB");
                return bytes;
            }
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not read schema URL: " + e.getMessage(), e);
        }
    }

    public List<ApiOperationDto> parseOperations(byte[] bytes, String name) {
        if (bytes == null || bytes.length == 0 || bytes.length > MAX_BYTES) {
            throw new IllegalArgumentException("Schema must be 1 byte to 5 MiB");
        }
        JsonNode root;
        try {
            String trimmed = new String(bytes, java.nio.charset.StandardCharsets.UTF_8).stripLeading();
            root = (trimmed.startsWith("{") ? jsonMapper : yamlMapper).readTree(bytes);
        } catch (IOException e) {
            throw new IllegalArgumentException("Invalid OpenAPI/Swagger document", e);
        }
        if (root == null || !root.isObject() ||
            !(root.path("openapi").asText("").startsWith("3.") || "2.0".equals(root.path("swagger").asText())) ||
            !root.path("paths").isObject()) {
            throw new IllegalArgumentException("OpenAPI 3 or Swagger 2 document with paths is required");
        }
        List<ApiOperationDto> operations = new ArrayList<>();
        root.path("paths").fields().forEachRemaining(pathEntry -> {
            String path = pathEntry.getKey();
            JsonNode pathNode = pathEntry.getValue();
            pathNode.fields().forEachRemaining(methodEntry -> {
                String method = methodEntry.getKey().toLowerCase(Locale.ROOT);
                if (!METHODS.contains(method) || !methodEntry.getValue().isObject()) return;
                JsonNode operation = methodEntry.getValue();
                String operationId = operation.path("operationId").asText(method.toUpperCase(Locale.ROOT) + " " + path);
                List<String> tags = new ArrayList<>();
                operation.path("tags").forEach(tag -> tags.add(tag.asText()));
                Map<String, ApiParameterDto> params = new LinkedHashMap<>();
                collectParameters(root, pathNode.path("parameters"), params);
                collectParameters(root, operation.path("parameters"), params);
                operations.add(new ApiOperationDto(path, method.toUpperCase(Locale.ROOT), operationId,
                    text(operation, "summary"), text(operation, "description"), tags,
                    new ArrayList<>(params.values()), operation.path("requestBody").path("required").asBoolean(false)));
            });
        });
        if (operations.isEmpty()) throw new IllegalArgumentException("OpenAPI/Swagger document has no HTTP operations");
        return operations;
    }

    private static void collectParameters(JsonNode root, JsonNode array, Map<String, ApiParameterDto> params) {
        if (!array.isArray()) return;
        for (JsonNode raw : array) {
            JsonNode parameter = raw;
            String ref = raw.path("$ref").asText("");
            if (ref.startsWith("#/")) parameter = root.at(ref.substring(1));
            if (!parameter.isObject()) continue;
            String name = text(parameter, "name");
            String in = text(parameter, "in");
            if (name == null || in == null) continue;
            String type = text(parameter.path("schema"), "type");
            if (type == null) type = text(parameter, "type");
            params.put(in + ":" + name, new ApiParameterDto(name, in,
                parameter.path("required").asBoolean(false), type, text(parameter, "description")));
        }
    }

    private static String text(JsonNode node, String field) {
        String value = node.path(field).asText(null);
        return value == null || value.isBlank() ? null : value;
    }
}
