package com.schemathesis.controller;

import com.schemathesis.service.EnvironmentProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/projects/{projectId}/environment-profiles")
public class EnvironmentProfileController {
    private final EnvironmentProfileService profiles;

    @GetMapping
    public List<EnvironmentProfileService.ProfileDto> list(@PathVariable String projectId) {
        return profiles.list(projectId);
    }

    @GetMapping("/{id}")
    public EnvironmentProfileService.ProfileDto get(@PathVariable String projectId, @PathVariable String id) {
        return profiles.get(projectId, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EnvironmentProfileService.ProfileDto create(@PathVariable String projectId,
            @RequestBody EnvironmentProfileService.Input input) {
        return profiles.create(projectId, input);
    }

    @PutMapping("/{id}")
    public EnvironmentProfileService.ProfileDto update(@PathVariable String projectId, @PathVariable String id,
            @RequestBody EnvironmentProfileService.Input input) {
        return profiles.update(projectId, id, input);
    }

    @PostMapping("/{id}/copy")
    @ResponseStatus(HttpStatus.CREATED)
    public EnvironmentProfileService.ProfileDto copy(@PathVariable String projectId, @PathVariable String id,
            @RequestBody Map<String, String> input) {
        return profiles.copy(projectId, id, input.get("name"));
    }

    @PostMapping("/{id}/probe")
    public EnvironmentProfileService.ProbeResult probe(@PathVariable String projectId, @PathVariable String id) {
        return profiles.probe(projectId, id);
    }

    @PutMapping("/{id}/default")
    public EnvironmentProfileService.ProfileDto makeDefault(@PathVariable String projectId, @PathVariable String id) {
        return profiles.makeDefault(projectId, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String projectId, @PathVariable String id) {
        profiles.delete(projectId, id);
    }
}
