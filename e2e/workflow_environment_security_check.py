import json
import subprocess
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
PROJECT = '1e15c156-8cba-4a6d-ba4e-753481061fa1'
ORIGINAL = 'c7aad7d3-65c9-4ffc-83c9-0f34969d2898'
session = requests.Session(); session.trust_env = False
prefix = f'{BASE}/projects/{PROJECT}/environment-profiles'
existing = session.get(prefix, timeout=10).json()
copy = next((item for item in existing if item['name'] == '变量与继承验收'), None)
if copy is None:
    response = session.post(f'{prefix}/{ORIGINAL}/copy', json={'name': '变量与继承验收'}, timeout=10)
    assert response.status_code == 201, (response.status_code, response.text[:150])
    copy = response.json()
assert copy['authConfigured'] and 'fixture-secret' not in json.dumps(copy)

input_data = {'name': copy['name'], 'baseUrl': 'http://${HOST}:19090',
              'description': '变量覆盖与凭据保留', 'environmentType': 'test',
              'requestTimeout': 3, 'tlsVerify': True, 'proxyUrl': '',
              'headers': [{'name': 'Accept', 'value': 'application/json', 'sensitive': False}],
              'variables': [{'name': 'HOST', 'value': '127.0.0.1', 'sensitive': False}],
              'auth': {'type': 'api_key', 'headerName': 'X-Test-Token', 'secret': ''}}
updated = session.put(f'{prefix}/{copy["id"]}', json=input_data, timeout=10)
assert updated.status_code == 200, (updated.status_code, updated.text[:150])
assert updated.json()['authConfigured'] and 'fixture-secret' not in updated.text
probe = session.post(f'{prefix}/{copy["id"]}/probe', timeout=10)
assert probe.status_code == 200 and probe.json()['reachable']

doc = session.get(f'{BASE}/projects/{PROJECT}/documents', timeout=10).json()[0]
config = {'name': f'变量环境继承验收 {time.time_ns()}', 'projectId': PROJECT,
          'documentId': doc['id'], 'environmentId': copy['id'], 'inheritEnvironment': True,
          'schema': {'type': 'file', 'fileId': doc['fileId']}, 'baseUrl': 'http://${HOST}:19090',
          'workers': 1, 'phases': ['fuzzing'], 'filters': {'includeOperationId': ['getSecure']},
          'generation': {'mode': 'positive', 'maxExamples': 1},
          'report': {'report': ['junit'], 'outputSanitize': True}}
plan = session.post(f'{BASE}/projects/{PROJECT}/plans', json=config, timeout=10)
assert plan.status_code == 201, (plan.status_code, plan.text[:200])
run_response = session.post(f'{BASE}/runs', json={'planId': plan.json()['id']}, timeout=10)
assert run_response.status_code == 201
run_id = run_response.json()['runId']
for _ in range(45):
    run = session.get(f'{BASE}/runs/{run_id}', timeout=10).json()
    if run['status'] not in ('queued', 'running'):
        break
    time.sleep(1)
assert run['status'] == 'passed', run['status']
snapshot = session.get(f'{BASE}/runs/{run_id}/config', timeout=10).json()
assert snapshot['baseUrl'] == 'http://127.0.0.1:19090'
assert 'fixture-secret' not in json.dumps(snapshot)
query = subprocess.run(['docker','exec','-i','apitest-mysql','sh','-c',
    'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -N -B apitest'],
    input=f"SELECT settings_ciphertext FROM environment_profile WHERE environment_id='{copy['id']}';",
    text=True,capture_output=True,check=True)
assert query.stdout.strip() and 'fixture-secret' not in query.stdout
result = {'environmentId': copy['id'], 'runId': run_id, 'status': run['status'],
          'variableBaseUrlResolved': snapshot['baseUrl'], 'copiedAuthRetained': True,
          'secretAbsentFromDatabaseApiAndSnapshot': True}
Path('/data/Apitest/e2e/workflow-environment-security-result.json').write_text(json.dumps(result, indent=2))
print(json.dumps(result))
