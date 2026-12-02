"""Real HTTP regression: fail -> reproduce -> switch target to fixed fixture -> verify."""
import json
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
session = requests.Session()
session.trust_env = False
name = f'受控复测验收 {time.time_ns()}'


def call(method, path, data=None, expected=200):
    response = session.request(method, BASE + path, json=data, timeout=20)
    assert response.status_code == expected, (method, path, response.status_code, response.text[:250])
    return response.json() if response.content else None


def await_run(run_id):
    for _ in range(45):
        run = call('GET', f'/runs/{run_id}')
        if run['status'] not in ('queued', 'running'):
            return run
        time.sleep(1)
    raise AssertionError(f'run did not finish: {run_id}')


project = call('POST', '/projects', {'name': name, 'description': '可复现的失败/修复测试目标'}, 201)
project_id = project['id']
document = call('POST', f'/projects/{project_id}/documents/import-url',
                {'name': '受控缺陷 Schema', 'url': 'http://127.0.0.1:19090/openapi-fail.json'}, 201)
environment = call('POST', f'/projects/{project_id}/environments',
                   {'name': 'Buggy', 'baseUrl': 'http://127.0.0.1:19090'}, 201)
operation = call('GET', f'/projects/{project_id}/documents/{document["id"]}/operations')[0]
config = {'name': name + ' · 示例阶段', 'projectId': project_id,
          'documentId': document['id'], 'environmentId': environment['id'],
          'schema': {'type': 'file', 'fileId': document['fileId']},
          'baseUrl': 'http://127.0.0.1:19090', 'workers': 1,
          'phases': ['examples'], 'filters': {'includeOperationId': [operation['operationId']]},
          'generation': {'mode': 'positive', 'maxExamples': 1},
          'network': {'requestTimeout': 5},
          'report': {'report': ['junit'], 'outputSanitize': True}}
plan = call('POST', f'/projects/{project_id}/plans', config, 201)
initial = await_run(call('POST', '/runs', {'planId': plan['id']}, 201)['runId'])
assert initial['status'] == 'failed', initial
failure = next(item for item in call('GET', f'/runs/{initial["runId"]}/cases') if item['status'] == 'failed')
defect = call('POST', f'/projects/{project_id}/defects',
              {'runId': initial['runId'], 'caseId': failure['id']}, 201)
buggy_retest = await_run(call('POST', f'/defects/{defect["id"]}/retest', expected=201)['runId'])
assert buggy_retest['status'] == 'failed', buggy_retest
unfixed = call('POST', f'/defects/{defect["id"]}/verify', {'runId': buggy_retest['runId']})
assert unfixed['status'] == 'reopened' and len(unfixed['occurrences']) >= 2, unfixed

saved_config = call('GET', f'/plans/{plan["id"]}')
saved_config['baseUrl'] = 'http://127.0.0.1:19091'
call('PUT', f'/plans/{plan["id"]}', saved_config)
fixed_retest = await_run(call('POST', f'/defects/{defect["id"]}/retest', expected=201)['runId'])
assert fixed_retest['status'] == 'passed', fixed_retest
verified = call('POST', f'/defects/{defect["id"]}/verify', {'runId': fixed_retest['runId']})
assert verified['status'] == 'verified' and verified['latestRunId'] == fixed_retest['runId']
result = {'projectId': project_id, 'planId': plan['id'], 'defectId': defect['id'],
          'initialRun': initial['runId'], 'buggyRetestRun': buggy_retest['runId'],
          'fixedRetestRun': fixed_retest['runId'], 'firstStatus': initial['status'],
          'unfixedStatus': unfixed['status'], 'fixedStatus': verified['status'],
          'occurrences': len(verified['occurrences'])}
Path('/data/Apitest/e2e/enterprise-retest-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2))
print(json.dumps(result, ensure_ascii=False))
