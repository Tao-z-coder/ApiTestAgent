import copy
import json
import os
import subprocess
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
saved = json.loads(Path('/data/Apitest/e2e/enterprise-retest-result.json').read_text())
session = requests.Session(); session.trust_env = False
plan_id = saved['planId']; defect_id = saved['defectId']; project_id = saved['projectId']
original = session.get(f'{BASE}/plans/{plan_id}', timeout=10).json()
fixed_server = None


def wait_run(run_id):
    for _ in range(45):
        run = session.get(f'{BASE}/runs/{run_id}', timeout=10).json()
        if run['status'] not in ('queued', 'running'):
            return run
        time.sleep(1)
    raise AssertionError('run timeout')


try:
    buggy = copy.deepcopy(original); buggy['baseUrl'] = 'http://127.0.0.1:19090'
    assert session.put(f'{BASE}/plans/{plan_id}', json=buggy, timeout=10).status_code == 200
    run_response = session.post(f'{BASE}/runs', json={'planId': plan_id}, timeout=10)
    assert run_response.status_code == 201
    failed = wait_run(run_response.json()['runId'])
    assert failed['status'] == 'failed'
    case = next(item for item in session.get(f'{BASE}/runs/{failed["runId"]}/cases', timeout=10).json() if item['status'] == 'failed')
    save = session.post(f'{BASE}/projects/{project_id}/defects',
                        json={'runId': failed['runId'], 'caseId': case['id']}, timeout=10)
    assert save.status_code == 201
    assert save.json()['status'] == 'reopened', save.json()['status']
    stale = session.post(f'{BASE}/defects/{defect_id}/verify',
                         json={'runId': saved['fixedRetestRun']}, timeout=10)
    assert stale.status_code == 409, stale.status_code

    env = dict(os.environ, APITEST_FIX_BUG='1', APITEST_FIXTURE_PORT='19091')
    fixed_server = subprocess.Popen(['python3', '/data/Apitest/e2e/fixture_api.py'], env=env,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(20):
        try:
            if session.get('http://127.0.0.1:19091/health', timeout=1).status_code == 200: break
        except requests.RequestException: pass
        time.sleep(.2)
    restored = copy.deepcopy(original); restored['baseUrl'] = 'http://127.0.0.1:19091'
    assert session.put(f'{BASE}/plans/{plan_id}', json=restored, timeout=10).status_code == 200
    retest = session.post(f'{BASE}/defects/{defect_id}/retest', timeout=10)
    assert retest.status_code == 201
    fixed = wait_run(retest.json()['runId'])
    assert fixed['status'] == 'passed'
    verified = session.post(f'{BASE}/defects/{defect_id}/verify', json={'runId': fixed['runId']}, timeout=10)
    assert verified.status_code == 200 and verified.json()['status'] == 'verified'
    result = {'defectId': defect_id, 'newFailureRun': failed['runId'], 'reopened': True,
              'oldPassRejected': True, 'newFixedRun': fixed['runId'], 'verified': True}
    Path('/data/Apitest/e2e/enterprise-defect-reopen-result.json').write_text(json.dumps(result, indent=2))
    print(json.dumps(result))
finally:
    session.put(f'{BASE}/plans/{plan_id}', json=original, timeout=10)
    if fixed_server:
        fixed_server.terminate(); fixed_server.wait(timeout=5)
