import datetime
import json
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
PROJECT = '6252a115-6bb2-4c91-8906-544230bd51ce'
DOCUMENT = '8759f832-a144-41db-b518-c6894679bc73'
session = requests.Session(); session.trust_env = False
doc = session.get(f'{BASE}/projects/{PROJECT}/documents/{DOCUMENT}', timeout=10).json()
env = session.get(f'{BASE}/projects/{PROJECT}/environments', timeout=10).json()[0]
config = {'name': f'预期 4xx 分类回归 {time.time_ns()}', 'projectId': PROJECT,
          'documentId': DOCUMENT, 'environmentId': env['id'],
          'schema': {'type': 'file', 'fileId': doc['fileId']},
          'baseUrl': env['baseUrl'], 'workers': 1,
          'phases': ['fuzzing'], 'filters': {'includeOperationId': ['getItem']},
          'generation': {'mode': 'negative', 'maxExamples': 8},
          'network': {'requestTimeout': 5},
          'report': {'report': ['junit'], 'outputSanitize': True}}
created = session.post(f'{BASE}/projects/{PROJECT}/plans', json=config, timeout=10)
assert created.status_code == 201, (created.status_code, created.text[:250])
plan_id = created.json()['id']
started = session.post(f'{BASE}/runs', json={'planId': plan_id}, timeout=10)
assert started.status_code == 201
run_id = started.json()['runId']
for _ in range(45):
    run = session.get(f'{BASE}/runs/{run_id}', timeout=10).json()
    if run['status'] not in ('queued', 'running'):
        break
    time.sleep(1)
assert run['status'] == 'passed', run
start = datetime.datetime.fromisoformat(run['startedAt'].replace('Z', '+00:00')).timestamp()
finish = datetime.datetime.fromisoformat(run['finishedAt'].replace('Z', '+00:00')).timestamp()
paths = []
for line in Path('/data/Apitest/e2e/target-requests.jsonl').read_text().splitlines():
    try: request = json.loads(line)
    except ValueError: continue
    if start - .5 <= request.get('at', 0) <= finish + .5 and request.get('path', '').startswith('/items/'):
        paths.append(request['path'])
invalid = []
for path in paths:
    try: value = int(path.rsplit('/', 1)[1])
    except ValueError: invalid.append(path); continue
    if not 1 <= value <= 5: invalid.append(path)
assert invalid, paths
summary = {'planId': plan_id, 'runId': run_id, 'status': run['status'],
           'generatedCases': run['generatedCases'], 'operationStats': run['stats'],
           'invalidInputPathsReturningDocumented400': invalid[:8]}
Path('/data/Apitest/e2e/enterprise-expected-4xx-result.json').write_text(json.dumps(summary, indent=2))
print(json.dumps(summary))
