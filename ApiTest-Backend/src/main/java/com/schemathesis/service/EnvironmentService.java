package com.schemathesis.service;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EnvironmentService {
    private final JdbcTemplate jdbc;
    private final ProjectStore projects;

    public record EnvironmentDto(String id, String projectId, String name, String baseUrl,
                                 Instant createdAt, Instant updatedAt) {}

    private static final RowMapper<EnvironmentDto> ROW = (rs, i) -> new EnvironmentDto(
        rs.getString("id"), rs.getString("project_id"), rs.getString("name"), rs.getString("base_url"),
        rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant());

    public List<EnvironmentDto> list(String projectId) {
        projects.get(projectId);
        return jdbc.query("SELECT * FROM test_environment WHERE project_id=? ORDER BY name", ROW, projectId);
    }

    public EnvironmentDto get(String projectId, String id) {
        projects.get(projectId);
        return jdbc.query("SELECT * FROM test_environment WHERE project_id=? AND id=?", ROW, projectId, id)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found in project"));
    }

    @Transactional
    public EnvironmentDto create(String projectId, String name, String baseUrl) {
        projects.get(projectId);
        validateUrl(baseUrl);
        String id = UUID.randomUUID().toString();
        Timestamp now = Timestamp.from(Instant.now());
        try {
            jdbc.update("INSERT INTO test_environment (id,project_id,name,base_url,created_at,updated_at) VALUES (?,?,?,?,?,?)",
                id, projectId, name.trim(), baseUrl.trim(), now, now);
            jdbc.update("UPDATE project SET default_environment_id=?, updated_at=? " +
                "WHERE id=? AND default_environment_id IS NULL", id, now, projectId);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Environment name already exists in project", e);
        }
        return get(projectId, id);
    }

    public EnvironmentDto update(String projectId, String id, String name, String baseUrl) {
        get(projectId, id);
        validateUrl(baseUrl);
        try {
            jdbc.update("UPDATE test_environment SET name=?,base_url=?,updated_at=? WHERE project_id=? AND id=?",
                name.trim(), baseUrl.trim(), Timestamp.from(Instant.now()), projectId, id);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Environment name already exists in project", e);
        }
        return get(projectId, id);
    }

    @Transactional
    public void delete(String projectId, String id) {
        get(projectId, id);
        jdbc.update("UPDATE project SET default_environment_id=NULL WHERE id=? AND default_environment_id=?",
            projectId, id);
        jdbc.update("DELETE FROM environment_profile WHERE environment_id=? AND project_id=?", id, projectId);
        jdbc.update("DELETE FROM test_environment WHERE project_id=? AND id=?", projectId, id);
    }

    private void validateUrl(String raw) {
        try {
            String checked = raw.replaceAll("\\$\\{[A-Za-z_][A-Za-z0-9_]*}", "example.test");
            URI url = URI.create(checked);
            if (!("http".equals(url.getScheme()) || "https".equals(url.getScheme())) ||
                url.getHost() == null || url.getUserInfo() != null)
                throw new IllegalArgumentException("Base URL must be http(s) without embedded credentials");
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid environment Base URL", e);
        }
    }
}
