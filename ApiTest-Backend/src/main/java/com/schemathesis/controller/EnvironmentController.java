package com.schemathesis.controller;

import com.schemathesis.service.EnvironmentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/projects/{projectId}/environments")
@RequiredArgsConstructor
public class EnvironmentController {
    private final EnvironmentService environments;

    public record Input(@NotBlank @Size(max = 255) String name, @NotBlank String baseUrl) {}

    @GetMapping
    public List<EnvironmentService.EnvironmentDto> list(@PathVariable String projectId) {
        return environments.list(projectId);
    }

    @PostMapping
    public ResponseEntity<EnvironmentService.EnvironmentDto> create(@PathVariable String projectId,
            @Valid @RequestBody Input input) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(environments.create(projectId, input.name(), input.baseUrl()));
    }

    @GetMapping("/{id}")
    public EnvironmentService.EnvironmentDto get(@PathVariable String projectId, @PathVariable String id) {
        return environments.get(projectId, id);
    }

    @PutMapping("/{id}")
    public EnvironmentService.EnvironmentDto update(@PathVariable String projectId, @PathVariable String id,
            @Valid @RequestBody Input input) {
        return environments.update(projectId, id, input.name(), input.baseUrl());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String projectId, @PathVariable String id) {
        environments.delete(projectId, id);
        return ResponseEntity.noContent().build();
    }
}
