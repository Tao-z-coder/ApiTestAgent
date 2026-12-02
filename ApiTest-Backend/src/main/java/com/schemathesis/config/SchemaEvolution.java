package com.schemathesis.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.Timestamp;
import java.time.Instant;

/** Idempotent compatibility migration for the original two-table deployment. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@RequiredArgsConstructor
@Slf4j
public class SchemaEvolution implements ApplicationRunner {
    public static final String LEGACY_PROJECT_ID = "00000000-0000-0000-0000-000000000001";
    private final JdbcTemplate jdbc;

    @Override
    public void run(ApplicationArguments args) {
        addColumnIfMissing("test_plan", "project_id", "VARCHAR(36)");
        addColumnIfMissing("test_plan", "document_id", "VARCHAR(36)");
        addColumnIfMissing("run", "project_id", "VARCHAR(36)");
        addColumnIfMissing("run", "config_snapshot_json", "LONGTEXT");
        addColumnIfMissing("run", "generated_cases", "INT NOT NULL DEFAULT 0");
        addColumnIfMissing("run", "idempotency_key", "VARCHAR(128)");
        addColumnIfMissing("project", "default_environment_id", "VARCHAR(36)");
        addIndexIfMissing("test_plan", "idx_plan_project", "project_id");
        addIndexIfMissing("run", "idx_run_project", "project_id");
        addUniqueIndexIfMissing("run", "uk_run_project_idempotency", "project_id", "idempotency_key");

        Timestamp now = Timestamp.from(Instant.now());
        jdbc.update("INSERT INTO project (id, name, description, created_at, updated_at) " +
                "VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id=id",
            LEGACY_PROJECT_ID, "历史数据", "升级前创建的测试计划与运行记录", now, now);
        int plans = jdbc.update("UPDATE test_plan SET project_id=? WHERE project_id IS NULL OR project_id=''", LEGACY_PROJECT_ID);
        int runs = jdbc.update("UPDATE run SET project_id=? WHERE project_id IS NULL OR project_id=''", LEGACY_PROJECT_ID);
        jdbc.update("INSERT INTO schema_migration (version_no, description, applied_at) " +
            "VALUES (2, 'project and asset foundation', ?) ON DUPLICATE KEY UPDATE version_no=version_no", now);
        jdbc.update("INSERT INTO schema_migration (version_no, description, applied_at) " +
            "VALUES (3, 'defects and run idempotency', ?) ON DUPLICATE KEY UPDATE version_no=version_no", now);
        jdbc.update("INSERT INTO schema_migration (version_no, description, applied_at) " +
            "VALUES (4, 'encrypted environment profiles', ?) ON DUPLICATE KEY UPDATE version_no=version_no", now);
        jdbc.update("INSERT INTO schema_migration (version_no, description, applied_at) " +
            "VALUES (5, 'project default environment', ?) ON DUPLICATE KEY UPDATE version_no=version_no", now);
        log.info("Schema evolution V5 ready; backfilled {} plans and {} runs", plans, runs);
    }

    private void addColumnIfMissing(String table, String column, String definition) {
        Boolean exists = jdbc.execute((ConnectionCallback<Boolean>) connection -> {
            try (ResultSet columns = connection.getMetaData().getColumns(connection.getCatalog(), null, table, column)) {
                return columns.next();
            }
        });
        if (!Boolean.TRUE.equals(exists)) jdbc.execute("ALTER TABLE `" + table + "` ADD COLUMN `" + column + "` " + definition);
    }

    private void addIndexIfMissing(String table, String index, String column) {
        Boolean exists = jdbc.execute((ConnectionCallback<Boolean>) connection -> {
            try (ResultSet indexes = connection.getMetaData().getIndexInfo(connection.getCatalog(), null, table, false, false)) {
                while (indexes.next()) if (index.equals(indexes.getString("INDEX_NAME"))) return true;
                return false;
            }
        });
        if (!Boolean.TRUE.equals(exists)) jdbc.execute("CREATE INDEX `" + index + "` ON `" + table + "` (`" + column + "`)");
    }

    private void addUniqueIndexIfMissing(String table, String index, String first, String second) {
        Boolean exists = jdbc.execute((ConnectionCallback<Boolean>) connection -> {
            try (ResultSet indexes = connection.getMetaData().getIndexInfo(connection.getCatalog(), null, table, false, false)) {
                while (indexes.next()) if (index.equals(indexes.getString("INDEX_NAME"))) return true;
                return false;
            }
        });
        if (!Boolean.TRUE.equals(exists)) jdbc.execute("CREATE UNIQUE INDEX `" + index + "` ON `" + table + "` (`" + first + "`,`" + second + "`)");
    }
}
