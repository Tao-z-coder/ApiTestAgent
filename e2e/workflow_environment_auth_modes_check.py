"""Bearer and Basic environment credentials exercise the real CLI and HTTP target."""
import json
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
PROJECT = '1e15c156-8cba-4a6d-ba4e-753481061fa1'
session = requests.Session(); session.trust_env = False
results = []
for kind, source_kind, operation, secret, username in [
    ('bearer', 'bearer', 'getBearer', 'fixture-bearer-token', None),
    ('basic', 'basic', 'getBasic', 'fixture-pass', 'fixture-user'),
    ('custom', 'auth', 'getSecure', 'fixture-secret', None),
]:
    name = f'{kind} 环境验收 {time.time_ns()}'
    spec = session.post(f'{BASE}/projects/{PROJECT}/documents/import-url',
                        json={'name': name, 'url': f'http://127.0.0.1:19090/openapi-{source_kind}.json'}, timeout=10)
    assert spec.status_code == 201, (kind, spec.status_code, spec.text[:150])
    doc = spec.json()
    environment = session.post(f'{BASE}/projects/{PROJECT}/environment-profiles',
        json={'name': name, 'baseUrl': 'http://127.0.0.1:19090', 'environmentType': 'test',
              'auth': {'type': kind, 'headerName': 'X-Test-Token', 'username': username, 'secret': secret}}, timeout=10)
    assert environment.status_code == 201, (kind, environment.status_code, environment.text[:150])
    env = environment.json()
    assert env['authConfigured'] and secret not in environment.text
    config = {'name': name, 'projectId': PROJECT, 'documentId': doc['id'],
              'environmentId': env['id'], 'inheritEnvironment': True,
              'schema': {'type': 'file', 'fileId': doc['fileId']}, 'baseUrl': env['baseUrl'],
              'workers': 1, 'phases': ['fuzzing'], 'filters': {'includeOperationId': [operation]},
              'generation': {'mode': 'positive', 'maxExamples': 1},
              'report': {'report': ['junit'], 'outputSanitize': False}}
    plan = session.post(f'{BASE}/projects/{PROJECT}/plans', json=config, timeout=10)
    assert plan.status_code == 201, (kind, plan.status_code, plan.text[:150])
    started = session.post(f'{BASE}/runs', json={'planId': plan.json()['id']}, timeout=10)
    assert started.status_code == 201
    run_id = started.json()['runId']
    for _ in range(45):
        run = session.get(f'{BASE}/runs/{run_id}', timeout=10).json()
        if run['status'] not in ('queued', 'running'):
            break
        time.sleep(1)
    assert run['status'] == 'passed', (kind, run['status'], (run.get('logTail') or '')[-300:])
    snapshot = session.get(f'{BASE}/runs/{run_id}/config', timeout=10).json()
    assert snapshot['report']['outputSanitize'] is True
    assert secret not in json.dumps(snapshot) and secret not in json.dumps(run)
    results.append({'kind': kind, 'runId': run_id, 'generatedCases': run['generatedCases'],
                    'status': run['status'], 'authConfigured': env['authConfigured'],
                    'outputSanitized': snapshot['report']['outputSanitize']})
Path('/data/Apitest/e2e/workflow-auth-modes-result.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
print(json.dumps(results, ensure_ascii=False))
