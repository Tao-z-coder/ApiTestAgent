package com.schemathesis.controller;

import com.schemathesis.service.ProjectStore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {
    private final ProjectStore projects;

    public record ProjectInput(@NotBlank @Size(max = 255) String name, @Size(max = 5000) String description) {}

    @GetMapping
    public List<ProjectStore.ProjectDto> list() { return projects.list(); }

    @PostMapping
    public ResponseEntity<ProjectStore.ProjectDto> create(@Valid @RequestBody ProjectInput input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(projects.create(input.name(), input.description()));
    }

    @GetMapping("/{id}")
    public ProjectStore.ProjectDto get(@PathVariable String id) { return projects.get(id); }

    @PutMapping("/{id}")
    public ProjectStore.ProjectDto update(@PathVariable String id, @Valid @RequestBody ProjectInput input) {
        return projects.update(id, input.name(), input.description());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        projects.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/overview")
    public ProjectStore.Overview overview(@PathVariable String id) { return projects.overview(id); }
}
