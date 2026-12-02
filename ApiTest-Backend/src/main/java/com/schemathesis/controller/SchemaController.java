package com.schemathesis.controller;

import com.schemathesis.model.api.ApiOperationDto;
import com.schemathesis.service.SchemaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/schema")
@RequiredArgsConstructor
public class SchemaController {
    private final SchemaService schemaService;

    @PostMapping("/upload")
    public SchemaService.UploadResult upload(@RequestParam("file") MultipartFile file) throws IOException {
        return schemaService.upload(file);
    }

    @GetMapping("/{fileId}/operations")
    public List<ApiOperationDto> getOperations(@PathVariable String fileId) throws IOException {
        return schemaService.getOperations(fileId);
    }

    @PostMapping("/operations")
    public List<ApiOperationDto> getOperationsFromUrl(@RequestBody Map<String, String> body) throws IOException, InterruptedException {
        return schemaService.getOperationsFromUrl(body.get("url"));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidSchema(IllegalArgumentException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", e.getMessage()));
    }
}
