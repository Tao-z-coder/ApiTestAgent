"""Verify server-side resumable plan drafts."""
import json
import urllib.error
import urllib.request
from pathlib import Path

BASE = 'http://127.0.0.1:30002'
PROJECT = Path('/data/Apitest/e2e/enterprise-project-id.txt').read_text().strip()
PREFIX = f'/api/projects/{PROJECT}/drafts'


def call(method, path, data=None):
    body = json.dumps(data, ensure_ascii=False).encode() if data is not None else None
    req = urllib.request.Request(BASE + path, data=body,
        headers={'Content-Type': 'application/json'} if body else {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        raw = error.read()
        return error.code, json.loads(raw) if raw and raw.startswith(b'{') else None


status, draft = call('POST', PREFIX, {'name': '草稿回归', 'stepNo': 2,
    'config': {'name': '草稿回归', 'documentId': 'pending'}})
assert status == 201 and draft['stepNo'] == 2, (status, draft)
id = draft['id']
assert call('GET', PREFIX + '/' + id)[1]['config']['documentId'] == 'pending'
status, updated = call('PUT', PREFIX + '/' + id, {'name': '草稿回归', 'stepNo': 3,
    'config': {'name': '草稿回归', 'documentId': 'ready'}})
assert status == 200 and updated['stepNo'] == 3 and updated['config']['documentId'] == 'ready'
assert any(item['id'] == id for item in call('GET', PREFIX)[1])
assert call('DELETE', PREFIX + '/' + id)[0] == 204
assert call('GET', PREFIX + '/' + id)[0] == 404
print(json.dumps({'draftCrud': 'passed', 'projectId': PROJECT}))
