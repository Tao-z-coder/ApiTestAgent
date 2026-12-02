import datetime
import json
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
PROJECT = '1e15c156-8cba-4a6d-ba4e-753481061fa1'
ENVIRONMENT = 'c7aad7d3-65c9-4ffc-83c9-0f34969d2898'
session = requests.Session(); session.trust_env = False
doc = next(item for item in session.get(f'{BASE}/projects/{PROJECT}/documents', timeout=10).json() if item['name'] == '鉴权接口')
config = {'name': f'环境覆盖优先级 {time.time_ns()}', 'projectId': PROJECT,
          'documentId': doc['id'], 'environmentId': ENVIRONMENT, 'inheritEnvironment': True,
          'schema': {'type': 'file', 'fileId': doc['fileId']}, 'baseUrl': 'http://127.0.0.1:19090',
          'workers': 1, 'phases': ['fuzzing'], 'filters': {'includeOperationId': ['getSecure']},
          'generation': {'mode': 'positive', 'maxExamples': 1},
          'network': {'headers': [{'name': 'Accept', 'value': 'application/vnd.override+json'}],
                      'requestTimeout': 2, 'tlsVerify': False},
          'report': {'report': ['junit'], 'outputSanitize': True}}
plan = session.post(f'{BASE}/projects/{PROJECT}/plans', json=config, timeout=10)
assert plan.status_code == 201, (plan.status_code, plan.text[:180])
created = session.post(f'{BASE}/runs', json={'planId': plan.json()['id']}, timeout=10)
assert created.status_code == 201
run_id = created.json()['runId']
for _ in range(45):
    run = session.get(f'{BASE}/runs/{run_id}', timeout=10).json()
    if run['status'] not in ('queued','running'):
        break
    time.sleep(1)
assert run['status'] == 'passed', run['status']
snapshot = session.get(f'{BASE}/runs/{run_id}/config', timeout=10).json()
assert snapshot['network']['requestTimeout'] == 2
assert snapshot['network']['tlsVerify'] is False
start = datetime.datetime.fromisoformat(run['startedAt'].replace('Z','+00:00')).timestamp()
finish = datetime.datetime.fromisoformat(run['finishedAt'].replace('Z','+00:00')).timestamp()
matched = []
for line in Path('/data/Apitest/e2e/target-requests.jsonl').read_text().splitlines():
    try: request = json.loads(line)
    except ValueError: continue
    if start - .5 <= request.get('at',0) <= finish + .5 and request.get('path') == '/secure':
        matched.append(request)
assert matched and all(item['accept'] == 'application/vnd.override+json' for item in matched), matched
assert any(item['token'] for item in matched), matched
summary = {'runId': run_id, 'status': run['status'], 'planAcceptOverridesEnvironment': True,
           'environmentAuthenticationPreserved': True, 'timeoutOverrideSeconds': 2, 'tlsOverride': False}
Path('/data/Apitest/e2e/workflow-environment-precedence-result.json').write_text(json.dumps(summary,indent=2))
print(json.dumps(summary))
