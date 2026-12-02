package com.schemathesis.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.schemathesis.config.SchemathesisProperties;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class SchemaServiceTest {
    @TempDir Path tempDir;

    private SchemaService service() {
        SchemathesisProperties properties = new SchemathesisProperties();
        properties.setUploadDir(tempDir.toString());
        return new SchemaService(new ObjectMapper(), properties);
    }

    @Test
    void parsesOpenApiOperationsAndParameters() {
        String schema = """
            {"openapi":"3.0.3","paths":{"/items/{id}":{
              "parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"integer"}}],
              "get":{"operationId":"getItem","summary":"Read item","tags":["items"],
                "parameters":[{"name":"verbose","in":"query","schema":{"type":"boolean"}}],
                "responses":{"200":{"description":"ok"}}}}}}
            """;
        var operations = service().parseOperations(schema.getBytes(StandardCharsets.UTF_8), "api.json");
        assertEquals(1, operations.size());
        assertEquals("getItem", operations.get(0).operationId());
        assertEquals("GET", operations.get(0).method());
        assertEquals("/items/{id}", operations.get(0).path());
        assertEquals(2, operations.get(0).parameters().size());
        assertEquals("integer", operations.get(0).parameters().get(0).type());
        assertTrue(operations.get(0).parameters().get(0).required());
    }

    @Test
    void parsesSwaggerAndYaml() {
        String schema = """
            swagger: '2.0'
            paths:
              /ping:
                get:
                  operationId: ping
                  parameters:
                    - name: token
                      in: header
                      type: string
                  responses:
                    '200':
                      description: ok
            """;
        var operations = service().parseOperations(schema.getBytes(StandardCharsets.UTF_8), "api.yaml");
        assertEquals(1, operations.size());
        assertEquals("ping", operations.get(0).operationId());
        assertEquals("token", operations.get(0).parameters().get(0).name());
    }

    @Test
    void rejectsMalformedAndOperationlessDocuments() {
        var service = service();
        assertThrows(IllegalArgumentException.class,
            () -> service.parseOperations("not yaml: [".getBytes(StandardCharsets.UTF_8), "bad.yaml"));
        assertThrows(IllegalArgumentException.class,
            () -> service.parseOperations("{\"openapi\":\"3.0.3\",\"paths\":{}}".getBytes(StandardCharsets.UTF_8), "empty.json"));
    }

    @Test
    void storesValidatedSchemaBytesForImmutableDocumentVersion() throws Exception {
        String schema = "{" +
            "\"openapi\":\"3.0.3\",\"paths\":{\"/ping\":{\"get\":{\"operationId\":\"ping\",\"responses\":{\"200\":{\"description\":\"ok\"}}}}}}";
        var service = service();
        var stored = service.storeSchemaBytes(schema.getBytes(StandardCharsets.UTF_8), "ping.json");
        assertTrue(stored.fileId().endsWith(".json"));
        assertEquals("ping", service.getOperations(stored.fileId()).get(0).operationId());
        assertTrue(java.nio.file.Files.isRegularFile(service.resolveUpload(stored.fileId())));
    }
}
