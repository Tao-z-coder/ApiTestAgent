import json
import re
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
RUN_ID = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da'
PROJECT_ID = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080'

cases = requests.get(f'{BASE}/runs/{RUN_ID}/cases', timeout=10).json()
failure = next(case for case in cases if case['status'] in ('failed', 'error'))
response = requests.post(f'{BASE}/ai/jobs', json={'runId': RUN_ID, 'caseId': failure['id']}, timeout=10)
assert response.status_code == 201, (response.status_code, response.text[:250])
job = response.json()
assert job['runId'] == RUN_ID and job['caseId'] == failure['id']

for _ in range(70):
    job = requests.get(f'{BASE}/ai/jobs/{job["id"]}', timeout=10).json()
    if job['status'] not in ('queued', 'running'):
        break
    time.sleep(1)

assert job['status'] == 'completed', (job['status'], job.get('errorMessage'))
assert job['model'] == 'deepseek-flash'
assert len(job.get('resultMarkdown') or '') > 100
listed = requests.get(f'{BASE}/ai/jobs', params={'projectId': PROJECT_ID}, timeout=10).json()
assert any(item['id'] == job['id'] for item in listed)
assert all(not re.search(r'sk-[A-Za-z0-9_-]{20,}', json.dumps(item)) for item in listed)
summary = {'jobId': job['id'], 'runId': RUN_ID, 'caseId': failure['id'],
           'status': job['status'], 'model': job['model'],
           'resultLength': len(job['resultMarkdown']), 'listCount': len(listed)}
Path('/data/Apitest/e2e/enterprise-ai-job-result.json').write_text(
    json.dumps(summary, ensure_ascii=False, indent=2))
print(json.dumps(summary, ensure_ascii=False))
