import json
import requests

base = 'http://127.0.0.1:30012/api/projects/6252a115-6bb2-4c91-8906-544230bd51ce/drafts'
session = requests.Session(); session.trust_env = False
canary = 'Bearer draft-only-canary-value'
response = session.post(base, json={'name': '敏感字段脱敏验证', 'stepNo': 3,
    'config': {'headers': [{'name': 'Authorization', 'value': canary}],
               'network': {'auth': canary, 'headers': [{'name': 'X-Api-Key', 'value': canary}]},
               'token': canary}}, timeout=10)
assert response.status_code == 201, response.status_code
id = response.json()['id']
try:
    draft = session.get(base + '/' + id, timeout=10).json()
    assert canary not in json.dumps(draft), draft
    assert draft['config']['headers'][0]['name'] == 'Authorization'
    print({'draftId': id, 'sensitiveValuesRemoved': True})
finally:
    session.delete(base + '/' + id, timeout=10)
