package com.schemathesis.controller;

import com.schemathesis.service.DocumentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/projects/{projectId}/documents")
@RequiredArgsConstructor
public class DocumentController {
    private final DocumentService documents;

    public record UrlImport(@NotBlank @Size(max = 255) String name, @NotBlank String url) {}

    @GetMapping
    public List<DocumentService.DocumentDto> list(@PathVariable String projectId) {
        return documents.list(projectId);
    }

    @PostMapping("/import-url")
    public ResponseEntity<DocumentService.DocumentDto> importUrl(@PathVariable String projectId,
            @Valid @RequestBody UrlImport input) throws IOException, InterruptedException {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(documents.importUrl(projectId, input.name(), input.url()));
    }

    @PostMapping("/upload")
    public ResponseEntity<DocumentService.DocumentDto> upload(@PathVariable String projectId,
            @RequestParam(required = false) String name, @RequestParam("file") MultipartFile file) throws IOException {
        return ResponseEntity.status(HttpStatus.CREATED).body(documents.importFile(projectId, name, file));
    }

    @GetMapping("/{documentId}")
    public DocumentService.DocumentDto get(@PathVariable String projectId, @PathVariable String documentId) {
        return documents.get(projectId, documentId);
    }

    @PostMapping("/{documentId}/refresh")
    public ResponseEntity<DocumentService.DocumentDto> refresh(@PathVariable String projectId,
            @PathVariable String documentId) throws IOException, InterruptedException {
        return ResponseEntity.status(HttpStatus.CREATED).body(documents.refresh(projectId, documentId));
    }

    @GetMapping("/{documentId}/operations")
    public List<DocumentService.OperationDetail> operations(@PathVariable String projectId,
            @PathVariable String documentId) {
        return documents.operations(projectId, documentId);
    }

    @GetMapping("/{documentId}/operations/{operationId}")
    public DocumentService.OperationDetail operation(@PathVariable String projectId,
            @PathVariable String documentId, @PathVariable String operationId) {
        return documents.operation(projectId, documentId, operationId);
    }
}
