import concurrent.futures
import copy
import json
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
PROJECT = 'f822410c-4037-454d-9f9e-4ee879267116'
OTHER = '3a3bb8bd-8131-45b3-a918-01eb16752d52'
PLAN = 'cd3db1d5-1f9e-4945-abbd-eaaf23779031'
SAFE_PLAN = 'a896b601-65f2-4dd3-a4ef-d09ac190ae76'
RUN = '451ec5e7-390a-4718-8ca5-779ae3db05d9'
DEFECT = 'c7a488f9-6d91-4568-8e73-6a530f1cc44a'
session = requests.Session(); session.trust_env = False


def code(method, path, data=None):
    return session.request(method, BASE + path, json=data, timeout=15).status_code


documents = session.get(f'{BASE}/projects/{PROJECT}/documents', timeout=10).json()
document = documents[0]
assert code('POST', f'/projects/{PROJECT}/documents/import-url', {'name': '非法协议', 'url': 'file:///etc/passwd'}) == 400
bad_schema = code('POST', f'/projects/{PROJECT}/documents/import-url',
                  {'name': '无效 Schema', 'url': 'http://127.0.0.1:19090/health'})
assert bad_schema == 400, bad_schema
assert code('GET', f'/projects/{OTHER}/documents/{document["id"]}') == 404
config = session.get(f'{BASE}/plans/{PLAN}', timeout=10).json()
empty = copy.deepcopy(config); empty['name'] = '空接口范围应拒绝'; empty['filters']['includeOperationId'] = []
assert code('POST', f'/projects/{PROJECT}/plans', empty) == 400
assert code('POST', '/ai/jobs', {'runId': RUN, 'caseId': '00000000-0000-0000-0000-000000000000'}) == 404
assert code('POST', f'/projects/{OTHER}/defects', {'runId': RUN, 'caseId': 'not-present'}) == 404
assert code('PUT', f'/defects/{DEFECT}', {'status': 'invented', 'severity': 'high'}) == 400
assert code('PUT', '/defects/54f08e07-e7ce-40f9-aabb-e22d8fd3d7b0', {'status': 'verified'}) == 409
assert code('POST', f'/defects/{DEFECT}/verify', {'runId': '60c1d89f-dcb9-463e-abc7-bfe4c44f07da'}) == 400


def start(_):
    s = requests.Session(); s.trust_env = False
    response = s.post(f'{BASE}/runs', json={'planId': SAFE_PLAN}, timeout=15)
    assert response.status_code == 201, (response.status_code, response.text[:200])
    return response.json()['runId']


with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    run_ids = list(pool.map(start, range(2)))
assert len(set(run_ids)) == 2
statuses = {}
for _ in range(45):
    for run_id in run_ids:
        statuses[run_id] = session.get(f'{BASE}/runs/{run_id}', timeout=10).json()['status']
    if all(status not in ('queued', 'running') for status in statuses.values()):
        break
    time.sleep(1)
assert set(statuses.values()) == {'passed'}, statuses
result = {'invalidUrl': 400, 'invalidSchema': bad_schema, 'crossProjectDocument': 404,
          'emptyPlan': 400, 'invalidAiCase': 404, 'invalidDefectStatus': 400,
          'concurrentRuns': run_ids, 'concurrentStatuses': statuses,
          'independentRunsWithoutSharedKey': True}
Path('/data/Apitest/e2e/enterprise-negative-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2))
print(json.dumps(result, ensure_ascii=False))
