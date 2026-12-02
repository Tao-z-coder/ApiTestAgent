package com.schemathesis.service;

import com.schemathesis.model.dto.TestPlanConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Keeps the bound document, selected operations and project environment consistent on create and edit. */
@Service
@RequiredArgsConstructor
public class ProjectPlanValidator {
    private final DocumentService documents;
    private final EnvironmentService environments;

    public void validate(String projectId, String documentId, TestPlanConfig config) {
        PlanPhasePolicy.assertSupported(config);
        if (documentId == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a document version");
        DocumentService.DocumentDto document = documents.get(projectId, documentId);
        if (!"PARSED".equals(document.parseStatus()) || config.getSchema() == null ||
            !"file".equals(config.getSchema().getType()) || !document.fileId().equals(config.getSchema().getFileId()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plan schema must match the selected document version");
        if (config.getEnvironmentId() != null && !config.getEnvironmentId().isBlank()) {
            var environment = environments.get(projectId, config.getEnvironmentId());
            if (config.getBaseUrl() == null || config.getBaseUrl().isBlank()) config.setBaseUrl(environment.baseUrl());
        }
        if (config.getBaseUrl() == null || config.getBaseUrl().isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Target Base URL is required");
        if (config.getBaseUrl().contains("${") &&
            (config.getEnvironmentId() == null || !Boolean.TRUE.equals(config.getInheritEnvironment())))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Variable Base URL requires environment inheritance");
        try {
            URI target = URI.create(config.getBaseUrl().replaceAll("\\$\\{[A-Za-z_][A-Za-z0-9_]*}", "example.test"));
            if (!("http".equals(target.getScheme()) || "https".equals(target.getScheme())) ||
                target.getHost() == null || target.getUserInfo() != null)
                throw new IllegalArgumentException();
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid target Base URL", e);
        }
        List<String> chosen = config.getFilters() != null ? config.getFilters().getIncludeOperationId() : null;
        if (chosen == null || chosen.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select at least one operation");
        Set<String> allowed = documents.operations(projectId, document.id()).stream()
            .map(DocumentService.OperationDetail::operationId).collect(Collectors.toSet());
        if (!allowed.containsAll(chosen))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected operation does not belong to document");
        if (config.getNetwork() != null) {
            if (config.getNetwork().getAuth() != null && !config.getNetwork().getAuth().isBlank())
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Store authentication in the project environment");
            if (config.getNetwork().getHeaders() != null && config.getNetwork().getHeaders().stream()
                .anyMatch(header -> header.getName() != null && header.getName().toLowerCase(java.util.Locale.ROOT)
                    .matches(".*(authorization|cookie|token|secret|api[-_]?key|password).*")))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Store sensitive headers in the project environment");
        }
    }
}
