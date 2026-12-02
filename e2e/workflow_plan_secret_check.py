import copy
import requests

BASE = 'http://127.0.0.1:30012/api'
PROJECT = '1e15c156-8cba-4a6d-ba4e-753481061fa1'
PLAN = 'aea8604c-4dec-437d-bdbc-1f6f05c97086'
session = requests.Session(); session.trust_env = False
config = copy.deepcopy(session.get(f'{BASE}/plans/{PLAN}', timeout=10).json())
config['name'] = '拒绝敏感计划请求头'
config['network'] = {'headers': [{'name': 'Authorization', 'value': 'Bearer only-a-test-canary'}]}
response = session.post(f'{BASE}/projects/{PROJECT}/plans', json=config, timeout=10)
if response.status_code == 201:
    assert session.delete(f'{BASE}/plans/{response.json()["id"]}', timeout=10).status_code == 204
assert response.status_code == 400, (response.status_code, response.text[:200])
print({'sensitivePlanHeaderRejected': True, 'status': response.status_code})
