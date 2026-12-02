"""Validate that the deployed product rejects stateful plans while normal runs still work."""
import json
import time
import urllib.error
import urllib.request
import uuid

BASE = 'http://127.0.0.1:18082/api'
PROJECT = 'e8b20521-9406-4a71-a128-925db3f31267'
STATEFUL_PLAN = 'd249e5f2-1a50-4814-9939-6f80e74f8219'
SAFE_PLAN = 'a896b601-65f2-4dd3-a4ef-d09ac190ae76'


def request(path, method='GET', body=None):
    data = json.dumps(body).encode() if body is not None else None
    headers = {'Content-Type': 'application/json'} if data is not None else {}
    if path == '/runs' and method == 'POST':
        headers['Idempotency-Key'] = 'phase-guard-' + uuid.uuid4().hex
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        return error.code, None


before = len(request(f'/projects/{PROJECT}/runs')[1])
assert request('/runs', 'POST', {'planId': STATEFUL_PLAN})[0] == 422
assert len(request(f'/projects/{PROJECT}/runs')[1]) == before
config = request('/plans/' + STATEFUL_PLAN)[1]
config['name'] = '状态测试拒绝验收-' + uuid.uuid4().hex[:8]
assert request(f'/projects/{PROJECT}/plans', 'POST', config)[0] == 422
assert request('/plans', 'POST', config)[0] == 422
assert request('/plans/' + STATEFUL_PLAN + '/copy', 'POST')[0] == 422
safe_status, safe = request('/runs', 'POST', {'planId': SAFE_PLAN})
assert safe_status == 201, safe_status
for attempt in range(45):
    run = request('/runs/' + safe['runId'])[1]
    if run['status'] not in ('queued', 'running'):
        break
    time.sleep(1)
else:
    raise AssertionError('normal run did not finish')
assert run['status'] == 'passed', run['status']
assert run['generatedCases'] > 0
print(json.dumps({'statefulRunRejected': True, 'statefulProjectPlanRejected': True,
    'statefulLegacyPlanRejected': True, 'statefulCopyRejected': True,
    'statefulProjectRunCountUnchanged': before,
    'normalRunId': safe['runId'], 'normalRunStatus': run['status'],
    'normalGeneratedCases': run['generatedCases']}))
