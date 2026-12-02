"""Verify the incremental project/asset schema while preserving prior rows."""
import json
import subprocess
from pathlib import Path


def query(sql: str) -> list[str]:
    result = subprocess.run(
        ['docker', 'exec', '-i', 'apitest-mysql', 'sh', '-c',
         'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -N -B apitest'],
        input=sql, text=True, capture_output=True, check=True,
    )
    return result.stdout.strip().splitlines()


baseline = json.loads(Path('/data/Apitest/e2e/enterprise-pre-migration-counts.json').read_text())
tables = set(query('SHOW TABLES;'))
required = {'project', 'api_document', 'api_operation', 'test_environment', 'plan_draft',
            'ai_analysis', 'defect', 'defect_occurrence', 'environment_profile', 'schema_migration'}
assert required <= tables, sorted(required - tables)
plan_columns = set(query("SELECT column_name FROM information_schema.columns WHERE table_schema='apitest' AND table_name='test_plan';"))
run_columns = set(query("SELECT column_name FROM information_schema.columns WHERE table_schema='apitest' AND table_name='run';"))
assert {'project_id', 'document_id'} <= plan_columns
assert {'project_id', 'config_snapshot_json', 'generated_cases', 'idempotency_key'} <= run_columns
plans, runs = [int(x) for x in query('SELECT (SELECT COUNT(*) FROM test_plan), (SELECT COUNT(*) FROM run);')[0].split('\t')]
assert plans >= baseline['plans'] and runs >= baseline['runs'], (baseline, plans, runs)
assert query("SELECT COUNT(*) FROM project WHERE id='00000000-0000-0000-0000-000000000001';") == ['1']
assert query('SELECT COUNT(*) FROM test_plan WHERE project_id IS NULL;') == ['0']
assert query('SELECT COUNT(*) FROM run WHERE project_id IS NULL;') == ['0']
assert query('SELECT MAX(version_no) FROM schema_migration;') == ['4']
print(json.dumps({'tables': sorted(required), 'plans': plans, 'runs': runs, 'legacyBackfill': True}))
