import io
import json
import time
from pathlib import Path

import requests

session = requests.Session(); session.trust_env = False
base = 'http://127.0.0.1:30012/api'
name = f'接口资产分页验收 {time.time_ns()}'
created = session.post(base + '/projects', json={'name': name}, timeout=10)
assert created.status_code == 201
project = created.json()
paths = {f'/items/item{index:02}': {'get': {'operationId': f'getItem{index:02}',
    'summary': f'读取测试接口 {index:02}', 'tags': ['batch'], 'responses': {'200': {'description': 'ok'}}}}
    for index in range(60)}
schema = {'openapi': '3.0.3', 'info': {'title': 'Large asset UI fixture', 'version': '1.0'}, 'paths': paths}
uploaded = session.post(f'{base}/projects/{project["id"]}/documents/upload',
    data={'name': '60 个接口样本'},
    files={'file': ('large.json', io.BytesIO(json.dumps(schema).encode()), 'application/json')}, timeout=15)
assert uploaded.status_code == 201 and uploaded.json()['operationCount'] == 60
state = {'projectId': project['id'], 'documentId': uploaded.json()['id'], 'operationCount': 60}
Path('/data/Apitest/e2e/ux-large-api-state.json').write_text(json.dumps(state,indent=2))
print(json.dumps(state))
