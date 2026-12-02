"""Project -> immutable document -> environment -> plan -> real run -> report."""
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = 'http://127.0.0.1:30002'
ROOT = Path('/data/Apitest/e2e')
PROJECT = (ROOT / 'enterprise-project-id.txt').read_text().strip()
DOCUMENT = (ROOT / 'enterprise-document-latest-id.txt').read_text().strip()
ENVIRONMENT = (ROOT / 'enterprise-environment-id.txt').read_text().strip()


def call(method, path, data=None):
    body = json.dumps(data, ensure_ascii=False).encode() if data is not None else None
    request = urllib.request.Request(BASE + path, data=body,
        headers={'Content-Type': 'application/json'} if body else {}, method=method)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        raw = error.read()
        return error.code, json.loads(raw) if raw and raw.startswith(b'{') else None


document = call('GET', f'/api/projects/{PROJECT}/documents/{DOCUMENT}')[1]
environment = call('GET', f'/api/projects/{PROJECT}/environments/{ENVIRONMENT}')[1]
safe = ['homeUsingGET', 'queryAllUsingGET', 'retrieveUsingGET',
        'getRouteByTripIdUsingGET', 'getTrainTypeByTripIdUsingGET']
config = {
    'name': 'TrainTicket 项目安全范围标准测试',
    'projectId': PROJECT, 'documentId': DOCUMENT, 'environmentId': ENVIRONMENT,
    'schema': {'type': 'file', 'fileId': document['fileId']},
    'baseUrl': environment['baseUrl'], 'workers': 1,
    'phases': ['coverage', 'fuzzing'], 'filters': {'includeOperationId': safe},
    'generation': {'mode': 'all', 'maxExamples': 3, 'seed': 20261110},
    'network': {'rateLimit': '2/s', 'requestTimeout': 5.0},
    'report': {'report': ['junit'], 'outputSanitize': True},
}
status, plan = call('POST', f'/api/projects/{PROJECT}/plans', config)
assert status == 201 and plan['projectId'] == PROJECT and plan['documentId'] == DOCUMENT, (status, plan)
plan_id = plan['id']
(ROOT / 'enterprise-linked-plan-id.txt').write_text(plan_id)
status, plans = call('GET', f'/api/projects/{PROJECT}/plans')
assert status == 200 and any(item['planId'] == plan_id for item in plans), (status, plans)
status, started = call('POST', '/api/runs', {'planId': plan_id})
assert status == 201 and started['projectId'] == PROJECT, (status, started)
run_id = started['runId']
(ROOT / 'enterprise-linked-run-id.txt').write_text(run_id)
for _ in range(90):
    run = call('GET', '/api/runs/' + run_id)[1]
    if run['status'] not in ('queued', 'running'):
        break
    time.sleep(1)
else:
    raise AssertionError('linked run did not finish')
assert run['status'] in ('passed', 'failed') and run['generatedCases'] > 0, run
status, scoped_runs = call('GET', f'/api/projects/{PROJECT}/runs')
assert status == 200 and any(item['runId'] == run_id for item in scoped_runs)
status, cases = call('GET', '/api/runs/' + run_id + '/cases')
assert status == 200 and len(cases) == 5, (status, cases)
status, report = call('GET', '/api/runs/' + run_id + '/summary')
assert status == 200 and report['projectId'] == PROJECT
summary = {'projectId': PROJECT, 'documentId': DOCUMENT, 'planId': plan_id, 'runId': run_id,
           'status': run['status'], 'operationStats': run['stats'],
           'generatedCases': run['generatedCases'], 'caseCount': len(cases)}
(ROOT / 'enterprise-linked-result.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2))
print(json.dumps(summary, ensure_ascii=False))
