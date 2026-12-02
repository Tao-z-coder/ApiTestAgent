import copy
import requests

BASE = 'http://127.0.0.1:30012/api'
PLAN = 'cd3db1d5-1f9e-4945-abbd-eaaf23779031'
session = requests.Session(); session.trust_env = False
original = session.get(f'{BASE}/plans/{PLAN}', timeout=10).json()
invalid = copy.deepcopy(original)
invalid['schema']['fileId'] = '00000000-0000-0000-0000-000000000000.json'
response = session.put(f'{BASE}/plans/{PLAN}', json=invalid, timeout=10)
if response.status_code == 200:
    restored = session.put(f'{BASE}/plans/{PLAN}', json=original, timeout=10)
    assert restored.status_code == 200, 'Could not restore test plan after failed integrity check'
assert response.status_code == 400, (response.status_code, response.text[:250])
assert session.get(f'{BASE}/plans/{PLAN}', timeout=10).json()['schema']['fileId'] == original['schema']['fileId']
print({'planId': PLAN, 'crossDocumentUpdateRejected': True, 'originalPreserved': True})
