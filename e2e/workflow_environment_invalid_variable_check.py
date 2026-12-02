import time
import requests

BASE = 'http://127.0.0.1:30012/api/projects/1e15c156-8cba-4a6d-ba4e-753481061fa1/environment-profiles'
session = requests.Session(); session.trust_env = False
response = session.post(BASE, json={'name': f'未定义变量校验 {time.time_ns()}',
    'baseUrl': 'http://${MISSING}:19090', 'environmentType': 'test', 'auth': {'type': 'none'}}, timeout=10)
if response.status_code == 201:
    assert session.delete(BASE + '/' + response.json()['id'], timeout=10).status_code == 204
assert response.status_code == 400, (response.status_code, response.text[:150])
print({'undefinedVariableRejected': True, 'status': response.status_code})
