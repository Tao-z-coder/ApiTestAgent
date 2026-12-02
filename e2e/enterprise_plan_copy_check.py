import json
import urllib.error
import urllib.request
from pathlib import Path

BASE = 'http://127.0.0.1:30002'
plan_id = Path('/data/Apitest/e2e/enterprise-linked-plan-id.txt').read_text().strip()
request = urllib.request.Request(BASE + '/api/plans/' + plan_id + '/copy', data=b'{}',
    headers={'Content-Type': 'application/json'}, method='POST')
try:
    with urllib.request.urlopen(request, timeout=10) as response:
        assert response.status == 201
        copied = json.load(response)
except urllib.error.HTTPError as error:
    raise AssertionError(f'copy HTTP {error.code}') from error
assert copied['id'] != plan_id and copied['projectId'] == 'ffa52ca7-ab26-4b8e-9851-4b9fa0352080'
with urllib.request.urlopen(BASE + '/api/plans/' + copied['id'], timeout=10) as response:
    config = json.load(response)
assert config['documentId'] == copied['documentId']
assert not config.get('network', {}).get('headers')
print(json.dumps({'copyPlanId': copied['id'], 'projectId': copied['projectId']}))
