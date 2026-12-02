package com.schemathesis.service;

import com.schemathesis.config.SchemaEvolution;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProjectStore {
    private final JdbcTemplate jdbc;

    public record ProjectDto(String id, String name, String description, String defaultEnvironmentId,
                             Instant createdAt, Instant updatedAt) {}
    public record Overview(long documentCount, long operationCount, long environmentCount, long planCount,
                           long runCount, long failedRunCount, long generatedCaseCount,
                           long defectCount, long openDefectCount) {}

    private static final RowMapper<ProjectDto> ROW = (rs, rowNum) -> new ProjectDto(
        rs.getString("id"), rs.getString("name"), rs.getString("description"),
        rs.getString("default_environment_id"),
        rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant());

    public List<ProjectDto> list() {
        return jdbc.query("SELECT * FROM project ORDER BY created_at DESC, name", ROW);
    }

    public ProjectDto get(String id) {
        return jdbc.query("SELECT * FROM project WHERE id=?", ROW, id).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    public ProjectDto create(String name, String description) {
        String id = UUID.randomUUID().toString();
        Timestamp now = Timestamp.from(Instant.now());
        try {
            jdbc.update("INSERT INTO project (id,name,description,created_at,updated_at) VALUES (?,?,?,?,?)",
                id, name.trim(), description, now, now);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Project name already exists", e);
        }
        return get(id);
    }

    public ProjectDto update(String id, String name, String description) {
        get(id);
        try {
            jdbc.update("UPDATE project SET name=?, description=?, updated_at=? WHERE id=?",
                name.trim(), description, Timestamp.from(Instant.now()), id);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Project name already exists", e);
        }
        return get(id);
    }

    public void delete(String id) {
        get(id);
        if (SchemaEvolution.LEGACY_PROJECT_ID.equals(id))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Historical project cannot be deleted");
        long references = count("SELECT COUNT(*) FROM api_document WHERE project_id=?", id)
            + count("SELECT COUNT(*) FROM test_environment WHERE project_id=?", id)
            + count("SELECT COUNT(*) FROM test_plan WHERE project_id=?", id)
            + count("SELECT COUNT(*) FROM run WHERE project_id=?", id)
            + count("SELECT COUNT(*) FROM plan_draft WHERE project_id=?", id);
        if (references > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Project has related records");
        jdbc.update("DELETE FROM project WHERE id=?", id);
    }

    public ProjectDto setDefaultEnvironment(String projectId, String environmentId) {
        get(projectId);
        Long match = jdbc.queryForObject(
            "SELECT COUNT(*) FROM test_environment WHERE project_id=? AND id=?", Long.class,
            projectId, environmentId);
        if (match == null || match == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found in project");
        jdbc.update("UPDATE project SET default_environment_id=?, updated_at=? WHERE id=?",
            environmentId, Timestamp.from(Instant.now()), projectId);
        return get(projectId);
    }

    public Overview overview(String id) {
        get(id);
        return new Overview(
            count("SELECT COUNT(*) FROM api_document WHERE project_id=?", id),
            count("SELECT COUNT(DISTINCT CONCAT(o.method,' ',o.path)) FROM api_operation o " +
                "JOIN api_document d ON d.id=o.document_id WHERE d.project_id=? " +
                "AND d.version_no=(SELECT MAX(v.version_no) FROM api_document v " +
                "WHERE v.project_id=d.project_id AND v.name=d.name)", id),
            count("SELECT COUNT(*) FROM test_environment WHERE project_id=?", id),
            count("SELECT COUNT(*) FROM test_plan WHERE project_id=?", id),
            count("SELECT COUNT(*) FROM run WHERE project_id=?", id),
            count("SELECT COUNT(*) FROM run WHERE project_id=? AND status IN ('FAILED','ERROR')", id),
            count("SELECT COALESCE(SUM(generated_cases),0) FROM run WHERE project_id=?", id),
            count("SELECT COUNT(*) FROM defect WHERE project_id=?", id),
            count("SELECT COUNT(*) FROM defect WHERE project_id=? AND status IN ('open','investigating','reopened')", id));
    }

    private long count(String sql, String id) {
        Long value = jdbc.queryForObject(sql, Long.class, id);
        return value == null ? 0 : value;
    }
}
