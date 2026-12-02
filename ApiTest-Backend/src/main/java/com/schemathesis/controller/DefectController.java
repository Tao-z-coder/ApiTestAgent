package com.schemathesis.controller;

import com.schemathesis.model.api.RunResponse;
import com.schemathesis.service.DefectService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class DefectController {
    private final DefectService defects;

    public record Source(@NotBlank String runId, @NotBlank String caseId) {}
    public record Edit(String status, String severity) {}
    public record Verification(@NotBlank String runId) {}

    @PostMapping("/api/projects/{projectId}/defects")
    @ResponseStatus(HttpStatus.CREATED)
    public DefectService.Defect save(@PathVariable String projectId, @Valid @RequestBody Source source) {
        return defects.save(projectId, source.runId(), source.caseId());
    }

    @GetMapping("/api/projects/{projectId}/defects")
    public List<DefectService.Defect> list(@PathVariable String projectId) {
        return defects.list(projectId);
    }

    @GetMapping("/api/defects/{id}")
    public DefectService.Defect get(@PathVariable String id) {
        return defects.get(id);
    }

    @PutMapping("/api/defects/{id}")
    public DefectService.Defect update(@PathVariable String id, @RequestBody Edit edit) {
        return defects.update(id, edit.status(), edit.severity());
    }

    @PostMapping("/api/defects/{id}/retest")
    @ResponseStatus(HttpStatus.CREATED)
    public RunResponse retest(@PathVariable String id) {
        return RunResponse.from(defects.retest(id));
    }

    @PostMapping("/api/defects/{id}/verify")
    public DefectService.Defect verify(@PathVariable String id, @Valid @RequestBody Verification verification) {
        return defects.verify(id, verification.runId());
    }
}
