import json
import time
import uuid
import concurrent.futures
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
PLAN = 'a896b601-65f2-4dd3-a4ef-d09ac190ae76'
session = requests.Session(); session.trust_env = False
key = f'apitest-e2e-{uuid.uuid4()}'
headers = {'Idempotency-Key': key}
first = session.post(f'{BASE}/runs', json={'planId': PLAN}, headers=headers, timeout=10)
retry = session.post(f'{BASE}/runs', json={'planId': PLAN}, headers=headers, timeout=10)
assert first.status_code == 201, first.status_code
assert retry.status_code == 200, retry.status_code
assert first.json()['runId'] == retry.json()['runId'], (first.json()['runId'], retry.json()['runId'])
run_id = first.json()['runId']
for _ in range(45):
    run = session.get(f'{BASE}/runs/{run_id}', timeout=10).json()
    if run['status'] not in ('queued', 'running'):
        break
    time.sleep(1)
assert run['status'] == 'passed', run
assert session.post(f'{BASE}/runs', json={'planId': PLAN},
                    headers={'Idempotency-Key': 'bad key'}, timeout=10).status_code == 400

race_key = f'apitest-race-{uuid.uuid4()}'
def race_start(_):
    own = requests.Session(); own.trust_env = False
    response = own.post(f'{BASE}/runs', json={'planId': PLAN},
                        headers={'Idempotency-Key': race_key}, timeout=15)
    return response.status_code, response.json()['runId']

with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    raced = list(pool.map(race_start, range(2)))
assert sorted(item[0] for item in raced) == [200, 201], raced
assert len({item[1] for item in raced}) == 1, raced
result = {'idempotencyKeyApplied': True, 'firstStatus': first.status_code,
          'retryStatus': retry.status_code, 'sameRunId': True, 'runId': run_id,
          'runStatus': run['status'], 'concurrentSameKeyCollapsed': True,
          'invalidKeyStatus': 400}
Path('/data/Apitest/e2e/enterprise-idempotency-result.json').write_text(json.dumps(result, indent=2))
print(json.dumps(result))
