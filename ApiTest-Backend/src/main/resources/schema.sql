CREATE TABLE IF NOT EXISTS test_plan (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  config_json TEXT,
  created_at DATETIME,
  updated_at DATETIME
);

CREATE TABLE IF NOT EXISTS run (
  run_id VARCHAR(36) PRIMARY KEY,
  idempotency_key VARCHAR(128),
  plan_id VARCHAR(36),
  plan_name VARCHAR(255),
  status VARCHAR(20),
  started_at DATETIME(3),
  finished_at DATETIME(3),
  duration_seconds DOUBLE,
  phases_json TEXT,
  stats_total INT DEFAULT 0,
  stats_passed INT DEFAULT 0,
  stats_failed INT DEFAULT 0,
  stats_error INT DEFAULT 0,
  stats_skipped INT DEFAULT 0,
  report_dir VARCHAR(1024),
  log_tail TEXT,
  INDEX idx_plan_id (plan_id),
  INDEX idx_status (status),
  INDEX idx_started_at (started_at)
);

CREATE TABLE IF NOT EXISTS project (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uk_project_name (name)
);

CREATE TABLE IF NOT EXISTS api_document (
  id VARCHAR(36) PRIMARY KEY,
  project_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  version_no INT NOT NULL,
  source_type VARCHAR(10) NOT NULL,
  source_url TEXT,
  file_id VARCHAR(80) NOT NULL,
  checksum CHAR(64) NOT NULL,
  parse_status VARCHAR(20) NOT NULL,
  parse_error TEXT,
  operation_count INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY uk_document_version (project_id, name, version_no),
  INDEX idx_document_project (project_id)
);

CREATE TABLE IF NOT EXISTS api_operation (
  id VARCHAR(36) PRIMARY KEY,
  document_id VARCHAR(36) NOT NULL,
  method VARCHAR(12) NOT NULL,
  path VARCHAR(1024) NOT NULL,
  operation_id VARCHAR(255),
  summary TEXT,
  description TEXT,
  tags_json TEXT,
  parameters_json TEXT,
  request_body_json LONGTEXT,
  responses_json LONGTEXT,
  raw_json LONGTEXT,
  sort_index INT NOT NULL DEFAULT 0,
  INDEX idx_operation_document (document_id),
  INDEX idx_operation_method (method)
);

CREATE TABLE IF NOT EXISTS test_environment (
  id VARCHAR(36) PRIMARY KEY,
  project_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  base_url VARCHAR(1024) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uk_environment_name (project_id, name),
  INDEX idx_environment_project (project_id)
);

CREATE TABLE IF NOT EXISTS environment_profile (
  environment_id VARCHAR(36) PRIMARY KEY,
  project_id VARCHAR(36) NOT NULL,
  description TEXT,
  environment_type VARCHAR(20) NOT NULL DEFAULT 'test',
  request_timeout DOUBLE,
  tls_verify TINYINT(1) NOT NULL DEFAULT 1,
  proxy_url VARCHAR(1024),
  settings_ciphertext LONGTEXT,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_env_profile_project (project_id)
);

CREATE TABLE IF NOT EXISTS plan_draft (
  id VARCHAR(36) PRIMARY KEY,
  project_id VARCHAR(36) NOT NULL,
  name VARCHAR(255),
  step_no INT NOT NULL DEFAULT 1,
  draft_json LONGTEXT,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_draft_project (project_id)
);

CREATE TABLE IF NOT EXISTS ai_analysis (
  id VARCHAR(36) PRIMARY KEY,
  run_id VARCHAR(36),
  case_id VARCHAR(100),
  status VARCHAR(20) NOT NULL,
  model VARCHAR(255) NOT NULL,
  result_markdown LONGTEXT,
  error_message TEXT,
  created_at DATETIME(3) NOT NULL,
  finished_at DATETIME(3),
  INDEX idx_ai_run (run_id),
  INDEX idx_ai_status (status)
);

CREATE TABLE IF NOT EXISTS defect (
  id VARCHAR(36) PRIMARY KEY,
  project_id VARCHAR(36) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  run_id VARCHAR(36) NOT NULL,
  case_id VARCHAR(36) NOT NULL,
  fingerprint CHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'medium',
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  failure_summary TEXT,
  latest_run_id VARCHAR(36),
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uk_defect_project_fingerprint (project_id, fingerprint),
  INDEX idx_defect_project_status (project_id, status)
);

CREATE TABLE IF NOT EXISTS defect_occurrence (
  id VARCHAR(36) PRIMARY KEY,
  defect_id VARCHAR(36) NOT NULL,
  run_id VARCHAR(36) NOT NULL,
  case_id VARCHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY uk_defect_occurrence (defect_id, run_id, case_id),
  INDEX idx_occurrence_defect (defect_id)
);

CREATE TABLE IF NOT EXISTS schema_migration (
  version_no INT PRIMARY KEY,
  description VARCHAR(255) NOT NULL,
  applied_at DATETIME(3) NOT NULL
);
