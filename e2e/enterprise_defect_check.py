import json
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
PROJECT_ID = 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080'
RUN_ID = '60c1d89f-dcb9-463e-abc7-bfe4c44f07da'
cases = requests.get(f'{BASE}/runs/{RUN_ID}/cases', timeout=10).json()
failure = next(item for item in cases if item['status'] == 'failed')
endpoint = f'{BASE}/projects/{PROJECT_ID}/defects'

created = requests.post(endpoint, json={'runId': RUN_ID, 'caseId': failure['id']}, timeout=10)
assert created.status_code == 201, (created.status_code, created.text[:250])
defect = created.json()
assert defect['projectId'] == PROJECT_ID and defect['caseId'] == failure['id']
again = requests.post(endpoint, json={'runId': RUN_ID, 'caseId': failure['id']}, timeout=10)
assert again.status_code == 201 and again.json()['id'] == defect['id']
detail = requests.get(f'{BASE}/defects/{defect["id"]}', timeout=10).json()
assert len(detail['occurrences']) == 1
updated = requests.put(f'{BASE}/defects/{defect["id"]}', json={'severity': 'high', 'status': 'investigating'}, timeout=10)
assert updated.status_code == 200 and updated.json()['severity'] == 'high'
verification = requests.post(f'{BASE}/defects/{defect["id"]}/verify', json={'runId': RUN_ID}, timeout=10)
assert verification.status_code == 409
listed = requests.get(endpoint, timeout=10).json()
assert any(item['id'] == defect['id'] for item in listed)
result = {'defectId': defect['id'], 'runId': RUN_ID, 'caseId': failure['id'],
          'deduplicated': True, 'occurrences': len(detail['occurrences']),
          'originalRunVerificationRejected': True, 'listCount': len(listed)}
Path('/data/Apitest/e2e/enterprise-defect-result.json').write_text(
    json.dumps(result, ensure_ascii=False, indent=2))
print(json.dumps(result, ensure_ascii=False))
