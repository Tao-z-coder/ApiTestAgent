package com.schemathesis.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.schemathesis.service.PlanDraftService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/projects/{projectId}/drafts")
@RequiredArgsConstructor
public class PlanDraftController {
    private final PlanDraftService drafts;

    public record Input(String name, @Min(1) @Max(5) int stepNo, @NotNull JsonNode config) {}

    @GetMapping
    public List<PlanDraftService.DraftDto> list(@PathVariable String projectId) { return drafts.list(projectId); }

    @PostMapping
    public ResponseEntity<PlanDraftService.DraftDto> create(@PathVariable String projectId,
            @Valid @RequestBody Input input) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(drafts.create(projectId, input.name(), input.stepNo(), input.config()));
    }

    @GetMapping("/{id}")
    public PlanDraftService.DraftDto get(@PathVariable String projectId, @PathVariable String id) {
        return drafts.get(projectId, id);
    }

    @PutMapping("/{id}")
    public PlanDraftService.DraftDto update(@PathVariable String projectId, @PathVariable String id,
            @Valid @RequestBody Input input) {
        return drafts.update(projectId, id, input.name(), input.stepNo(), input.config());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String projectId, @PathVariable String id) {
        drafts.delete(projectId, id);
        return ResponseEntity.noContent().build();
    }
}
