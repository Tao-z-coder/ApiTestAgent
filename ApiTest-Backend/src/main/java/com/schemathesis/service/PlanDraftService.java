package com.schemathesis.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlanDraftService {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final ProjectStore projects;

    public record DraftDto(String id, String projectId, String name, int stepNo, JsonNode config,
                           Instant createdAt, Instant updatedAt) {}

    private DraftDto mapRow(java.sql.ResultSet rs, int i) throws SQLException {
        try {
            return new DraftDto(rs.getString("id"), rs.getString("project_id"), rs.getString("name"),
                rs.getInt("step_no"), mapper.readTree(rs.getString("draft_json")),
                rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant());
        } catch (Exception e) { throw new SQLException("Invalid saved draft", e); }
    }

    public List<DraftDto> list(String projectId) {
        projects.get(projectId);
        return jdbc.query("SELECT * FROM plan_draft WHERE project_id=? ORDER BY updated_at DESC", this::mapRow, projectId);
    }

    public DraftDto get(String projectId, String id) {
        projects.get(projectId);
        return jdbc.query("SELECT * FROM plan_draft WHERE project_id=? AND id=?", this::mapRow, projectId, id)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Draft not found in project"));
    }

    public DraftDto create(String projectId, String name, int stepNo, JsonNode config) {
        projects.get(projectId);
        String id = UUID.randomUUID().toString();
        Timestamp now = Timestamp.from(Instant.now());
        jdbc.update("INSERT INTO plan_draft (id,project_id,name,step_no,draft_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
            id, projectId, name, stepNo, safeJson(config), now, now);
        return get(projectId, id);
    }

    public DraftDto update(String projectId, String id, String name, int stepNo, JsonNode config) {
        get(projectId, id);
        jdbc.update("UPDATE plan_draft SET name=?,step_no=?,draft_json=?,updated_at=? WHERE project_id=? AND id=?",
            name, stepNo, safeJson(config), Timestamp.from(Instant.now()), projectId, id);
        return get(projectId, id);
    }

    public void delete(String projectId, String id) {
        get(projectId, id);
        jdbc.update("DELETE FROM plan_draft WHERE project_id=? AND id=?", projectId, id);
    }

    private String safeJson(JsonNode input) {
        JsonNode copy = input.deepCopy();
        scrub(copy);
        return copy.toString();
    }

    private void scrub(JsonNode node) {
        if (node instanceof ObjectNode object) {
            var fields = new ArrayList<String>();
            object.fieldNames().forEachRemaining(fields::add);
            for (String field : fields) {
                String lower = field.toLowerCase(java.util.Locale.ROOT);
                if (java.util.Set.of("auth", "authorization", "apikey", "api_key", "token", "secret",
                        "password", "access_token", "refresh_token").contains(lower)) {
                    object.remove(field);
                } else if ("headers".equals(lower)) {
                    JsonNode headers = object.get(field);
                    if (headers instanceof ObjectNode headerMap) {
                        var headerNames = new ArrayList<String>();
                        headerMap.fieldNames().forEachRemaining(headerNames::add);
                        headerNames.forEach(name -> headerMap.put(name, "[REDACTED]"));
                    } else if (headers.isArray()) {
                        headers.forEach(header -> {
                            if (header instanceof ObjectNode entry) entry.remove("value");
                            scrub(header);
                        });
                    }
                } else {
                    scrub(object.get(field));
                }
            }
        } else if (node.isArray()) {
            node.forEach(this::scrub);
        }
    }
}
