"""Verify project environment persistence without storing credentials."""
import json
import urllib.error
import urllib.request
from pathlib import Path

BASE = 'http://127.0.0.1:30002'
PROJECT = Path('/data/Apitest/e2e/enterprise-project-id.txt').read_text().strip()
PREFIX = f'/api/projects/{PROJECT}/environments'


def call(method, path, data=None):
    body = json.dumps(data, ensure_ascii=False).encode() if data is not None else None
    request = urllib.request.Request(BASE + path, data=body,
        headers={'Content-Type': 'application/json'} if body else {}, method=method)
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        raw = error.read()
        return error.code, json.loads(raw) if raw and raw.startswith(b'{') else None


status, env = call('POST', PREFIX, {'name': 'TrainTicket 30004', 'baseUrl': 'http://152.136.19.189:30004'})
assert status == 201 and env['baseUrl'].endswith(':30004'), (status, env)
Path('/data/Apitest/e2e/enterprise-environment-id.txt').write_text(env['id'])
status, all_env = call('GET', PREFIX)
assert status == 200 and any(item['id'] == env['id'] for item in all_env)
status, updated = call('PUT', PREFIX + '/' + env['id'], {'name': env['name'], 'baseUrl': 'http://152.136.19.189:30004/'})
assert status == 200 and updated['baseUrl'].endswith('/'), (status, updated)
status, _ = call('POST', PREFIX, {'name': 'invalid', 'baseUrl': 'file:///etc/passwd'})
assert status == 400, status
status, disposable = call('POST', PREFIX, {'name': '删除回归环境', 'baseUrl': 'http://127.0.0.1:19090'})
assert status == 201
assert call('DELETE', PREFIX + '/' + disposable['id'])[0] == 204
assert call('GET', PREFIX + '/' + disposable['id'])[0] == 404
print(json.dumps({'projectId': PROJECT, 'environmentId': env['id'], 'crud': 'passed'}))
