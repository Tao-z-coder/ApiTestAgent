import copy
import io
import json
import time
from pathlib import Path

import requests

BASE = 'http://127.0.0.1:30012/api'
session = requests.Session(); session.trust_env = False
project = session.post(f'{BASE}/projects', json={'name': f'文档差异验收 {time.time_ns()}'}, timeout=10)
assert project.status_code == 201
project_id = project.json()['id']
source = json.loads(Path('/data/Apitest/e2e/openapi-pass.json').read_text())
changed = copy.deepcopy(source)
changed['paths'].pop('/echo')
changed['paths']['/items/{id}']['get']['responses']['200']['description'] = 'updated response definition'
changed['paths']['/health'] = {'get': {'operationId': 'healthCheck', 'responses': {'200': {'description': 'ok'}}}}


def upload(value):
    response = session.post(f'{BASE}/projects/{project_id}/documents/upload',
                            data={'name': '差异样本文档'},
                            files={'file': ('schema.json', io.BytesIO(json.dumps(value).encode()), 'application/json')},
                            timeout=10)
    assert response.status_code == 201, (response.status_code, response.text[:250])
    return response.json()


before = upload(source)
after = upload(changed)
assert before['versionNo'] == 1 and after['versionNo'] == 2
assert before['operationCount'] == 2 and after['operationCount'] == 2
result = {'projectId': project_id, 'beforeId': before['id'], 'afterId': after['id'],
          'expected': {'added': 1, 'modified': 1, 'removed': 1}}
Path('/data/Apitest/e2e/enterprise-document-diff-result.json').write_text(
    json.dumps(result, ensure_ascii=False, indent=2))
print(json.dumps(result, ensure_ascii=False))
