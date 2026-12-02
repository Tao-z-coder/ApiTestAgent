package com.schemathesis.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import com.schemathesis.model.api.ApiOperationDto;
import com.schemathesis.model.api.ApiParameterDto;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.sql.Timestamp;
import java.time.Instant;
import java.security.MessageDigest;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DocumentService {
    private final JdbcTemplate jdbc;
    private final ProjectStore projects;
    private final SchemaService schemas;
    private final ObjectMapper mapper;
    private final ObjectMapper yamlMapper = new ObjectMapper(new YAMLFactory());

    public record DocumentDto(String id, String projectId, String name, int versionNo, String sourceType,
                              String sourceUrl, String fileId, String checksum, String parseStatus,
                              String parseError, int operationCount, Instant createdAt) {}
    public record OperationDetail(String id, String documentId, String method, String path, String operationId,
                                  String summary, String description, List<String> tags,
                                  List<ApiParameterDto> parameters, JsonNode requestBody, JsonNode responses,
                                  JsonNode raw) {}

    private static final RowMapper<DocumentDto> DOCUMENT_ROW = (rs, i) -> new DocumentDto(
        rs.getString("id"), rs.getString("project_id"), rs.getString("name"), rs.getInt("version_no"),
        rs.getString("source_type"), rs.getString("source_url"), rs.getString("file_id"),
        rs.getString("checksum"), rs.getString("parse_status"), rs.getString("parse_error"),
        rs.getInt("operation_count"), rs.getTimestamp("created_at").toInstant());

    public List<DocumentDto> list(String projectId) {
        projects.get(projectId);
        return jdbc.query("SELECT * FROM api_document WHERE project_id=? ORDER BY created_at DESC, version_no DESC",
            DOCUMENT_ROW, projectId);
    }

    public DocumentDto get(String projectId, String documentId) {
        projects.get(projectId);
        return jdbc.query("SELECT * FROM api_document WHERE id=? AND project_id=?", DOCUMENT_ROW,
            documentId, projectId).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found in project"));
    }

    @Transactional(rollbackFor = Exception.class)
    public DocumentDto importUrl(String projectId, String name, String url) throws IOException, InterruptedException {
        projects.get(projectId);
        byte[] bytes = schemas.fetchSchemaBytes(url);
        String suffix = new String(bytes, StandardCharsets.UTF_8).stripLeading().startsWith("{") ? ".json" : ".yaml";
        SchemaService.UploadResult stored = schemas.storeSchemaBytes(bytes, "schema" + suffix);
        return persist(projectId, name, "url", url, stored.fileId(), bytes);
    }

    @Transactional(rollbackFor = Exception.class)
    public DocumentDto importFile(String projectId, String name, MultipartFile file) throws IOException {
        projects.get(projectId);
        SchemaService.UploadResult stored = schemas.upload(file);
        byte[] bytes = Files.readAllBytes(schemas.resolveUpload(stored.fileId()));
        String displayName = name == null || name.isBlank() ? stored.fileName() : name.trim();
        return persist(projectId, displayName, "file", null, stored.fileId(), bytes);
    }

    @Transactional(rollbackFor = Exception.class)
    public DocumentDto refresh(String projectId, String documentId) throws IOException, InterruptedException {
        DocumentDto previous = get(projectId, documentId);
        if (!"url".equals(previous.sourceType()) || previous.sourceUrl() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only URL documents can be refreshed");
        return importUrl(projectId, previous.name(), previous.sourceUrl());
    }

    private DocumentDto persist(String projectId, String name, String sourceType, String sourceUrl,
                                String fileId, byte[] bytes) throws IOException {
        List<ApiOperationDto> operations = schemas.parseOperations(bytes, fileId);
        JsonNode root = new String(bytes, StandardCharsets.UTF_8).stripLeading().startsWith("{")
            ? mapper.readTree(bytes) : yamlMapper.readTree(bytes);
        Integer nextVersion = jdbc.queryForObject(
            "SELECT COALESCE(MAX(version_no),0)+1 FROM api_document WHERE project_id=? AND name=?",
            Integer.class, projectId, name);
        String documentId = UUID.randomUUID().toString();
        String checksum;
        try {
            checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
        try {
            jdbc.update("INSERT INTO api_document (id,project_id,name,version_no,source_type,source_url,file_id,checksum,parse_status,parse_error,operation_count,created_at) " +
                    "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", documentId, projectId, name, nextVersion,
                sourceType, sourceUrl, fileId, checksum, "PARSED", null, operations.size(), Timestamp.from(Instant.now()));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Document version was imported concurrently; retry", e);
        }
        int index = 0;
        for (ApiOperationDto operation : operations) {
            JsonNode raw = root.path("paths").path(operation.path()).path(operation.method().toLowerCase(Locale.ROOT));
            jdbc.update("INSERT INTO api_operation (id,document_id,method,path,operation_id,summary,description,tags_json,parameters_json,request_body_json,responses_json,raw_json,sort_index) " +
                    "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                UUID.randomUUID().toString(), documentId, operation.method(), operation.path(),
                operation.operationId(), operation.summary(), operation.description(),
                mapper.writeValueAsString(operation.tags()), mapper.writeValueAsString(operation.parameters()),
                raw.path("requestBody").isMissingNode() ? null : raw.path("requestBody").toString(),
                raw.path("responses").toString(), raw.toString(), index++);
        }
        return get(projectId, documentId);
    }

    public List<OperationDetail> operations(String projectId, String documentId) {
        get(projectId, documentId);
        return jdbc.query("SELECT * FROM api_operation WHERE document_id=? ORDER BY sort_index", this::mapOperation,
            documentId);
    }

    public OperationDetail operation(String projectId, String documentId, String operationId) {
        get(projectId, documentId);
        return jdbc.query("SELECT * FROM api_operation WHERE id=? AND document_id=?", this::mapOperation,
            operationId, documentId).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Operation not found in document"));
    }

    private OperationDetail mapOperation(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        try {
            List<String> tags = mapper.readValue(rs.getString("tags_json"),
                new com.fasterxml.jackson.core.type.TypeReference<List<String>>() {});
            List<ApiParameterDto> parameters = mapper.readValue(rs.getString("parameters_json"),
                new com.fasterxml.jackson.core.type.TypeReference<List<ApiParameterDto>>() {});
            String requestBody = rs.getString("request_body_json");
            return new OperationDetail(rs.getString("id"), rs.getString("document_id"),
                rs.getString("method"), rs.getString("path"), rs.getString("operation_id"),
                rs.getString("summary"), rs.getString("description"), tags, parameters,
                requestBody == null ? null : mapper.readTree(requestBody),
                mapper.readTree(rs.getString("responses_json")), mapper.readTree(rs.getString("raw_json")));
        } catch (IOException e) {
            throw new java.sql.SQLException("Stored operation metadata is invalid", e);
        }
    }
}
