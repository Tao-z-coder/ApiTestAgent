"""Real environment defaults and encrypted auth are applied to Schemathesis runs."""
import json
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
ROOT = Path('/data/Apitest/e2e')
session = requests.Session(); session.trust_env = False
state_file = ROOT / 'workflow-environment-state.json'
if state_file.exists():
    state = json.loads(state_file.read_text())
    project_id = state['projectId']
else:
    response = session.post(BASE + '/projects', json={'name': f'工作流环境验收 {time.time_ns()}'}, timeout=10)
    assert response.status_code == 201
    project_id = response.json()['id']
    state = {'projectId': project_id}
    state_file.write_text(json.dumps(state))

prefix = f'{BASE}/projects/{project_id}'
docs = session.get(prefix + '/documents', timeout=10).json()
if docs:
    document = docs[0]
else:
    response = session.post(prefix + '/documents/import-url',
        json={'name': '鉴权接口', 'url': 'http://127.0.0.1:19090/openapi-auth.json'}, timeout=10)
    assert response.status_code == 201, (response.status_code, response.text[:200])
    document = response.json()

envs = session.get(prefix + '/environment-profiles', timeout=10).json()
input_data = {
    'name': '受控测试环境', 'description': '验证 Header 继承与凭据不回显',
    'environmentType': 'test', 'baseUrl': 'http://127.0.0.1:19090',
    'requestTimeout': 4.0, 'tlsVerify': True,
    'headers': [{'name': 'Accept', 'value': 'application/json', 'sensitive': False}],
    'variables': [{'name': 'TARGET_NAME', 'value': 'fixture', 'sensitive': False}],
    'auth': {'type': 'api_key', 'headerName': 'X-Test-Token', 'secret': 'fixture-secret'},
}
if envs:
    response = session.put(prefix + f'/environment-profiles/{envs[0]["id"]}', json=input_data, timeout=10)
else:
    response = session.post(prefix + '/environment-profiles', json=input_data, timeout=10)
assert response.status_code in (200, 201), (response.status_code, response.text[:250])
environment = response.json()
assert environment['authConfigured'] is True
assert environment['authType'] == 'api_key'
assert environment['environmentType'] == 'test'
assert environment['requestTimeout'] == 4.0
assert 'fixture-secret' not in json.dumps(environment)
readback = session.get(prefix + f'/environment-profiles/{environment["id"]}', timeout=10).json()
assert 'fixture-secret' not in json.dumps(readback)
assert readback['headers'][0]['name'] == 'Accept'

probe = session.post(prefix + f'/environment-profiles/{environment["id"]}/probe', timeout=10)
assert probe.status_code == 200 and probe.json()['reachable'] is True, (probe.status_code, probe.text[:200])
plan_config = {
    'name': f'环境鉴权运行 {time.time_ns()}', 'projectId': project_id,
    'documentId': document['id'], 'environmentId': environment['id'],
    'inheritEnvironment': True, 'schema': {'type': 'file', 'fileId': document['fileId']},
    'baseUrl': environment['baseUrl'], 'workers': 1, 'phases': ['fuzzing'],
    'filters': {'includeOperationId': ['getSecure']},
    'generation': {'mode': 'positive', 'maxExamples': 1},
    'report': {'report': ['junit'], 'outputSanitize': True},
}
created = session.post(prefix + '/plans', json=plan_config, timeout=10)
assert created.status_code == 201, (created.status_code, created.text[:250])
plan_id = created.json()['id']
started = session.post(BASE + '/runs', json={'planId': plan_id}, timeout=10)
assert started.status_code == 201
run_id = started.json()['runId']
for _ in range(45):
    run = session.get(BASE + f'/runs/{run_id}', timeout=10).json()
    if run['status'] not in ('queued', 'running'):
        break
    time.sleep(1)
assert run['status'] == 'passed', run['status']
assert run['stats']['passed'] == 1
assert 'fixture-secret' not in json.dumps(run)
result = {'projectId': project_id, 'environmentId': environment['id'], 'planId': plan_id,
          'runId': run_id, 'status': run['status'], 'authConfigured': True,
          'probeStatus': probe.json()['statusCode'], 'secretAbsentFromApi': True}
(ROOT / 'workflow-environment-result.json').write_text(json.dumps(result, indent=2))
print(json.dumps(result))
