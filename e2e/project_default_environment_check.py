"""Exercise project default environment persistence on disposable project data."""
import json
import urllib.error
import urllib.request
import uuid

BASE = 'http://127.0.0.1:18082/api'

def request(path, method='GET', body=None):
    data = None if body is None else json.dumps(body).encode()
    headers = {'Content-Type': 'application/json'} if data is not None else {}
    with urllib.request.urlopen(urllib.request.Request(BASE + path, data=data, method=method, headers=headers), timeout=15) as response:
        raw = response.read()
        return json.loads(raw) if raw else None

project = request('/projects', 'POST', {'name': '默认环境验收-' + uuid.uuid4().hex[:10], 'description': '自动化隔离数据'})
project_id = project['id']
created = []
try:
    first = request(f'/projects/{project_id}/environment-profiles', 'POST', {'name':'测试环境 A', 'baseUrl':'http://127.0.0.1:19090', 'auth':{'type':'none'}})
    created.append(first['id'])
    assert first['isDefault'] is True
    second = request(f'/projects/{project_id}/environment-profiles', 'POST', {'name':'测试环境 B', 'baseUrl':'http://127.0.0.1:19090', 'auth':{'type':'none'}})
    created.append(second['id'])
    assert second['isDefault'] is False
    assert request(f'/projects/{project_id}')['defaultEnvironmentId'] == first['id']
    switched = request(f'/projects/{project_id}/environment-profiles/{second["id"]}/default', 'PUT')
    assert switched['isDefault'] is True
    rows = request(f'/projects/{project_id}/environment-profiles')
    assert [row['id'] for row in rows if row['isDefault']] == [second['id']]
    assert request(f'/projects/{project_id}')['defaultEnvironmentId'] == second['id']
    other = request('/projects', 'POST', {'name':'默认环境隔离-' + uuid.uuid4().hex[:10]})
    try:
        try:
            request(f'/projects/{other["id"]}/environment-profiles/{second["id"]}/default', 'PUT')
            raise AssertionError('cross-project default switch was accepted')
        except urllib.error.HTTPError as error:
            assert error.code == 404, error.code
    finally:
        request(f'/projects/{other["id"]}', 'DELETE')
    request(f'/projects/{project_id}/environment-profiles/{second["id"]}', 'DELETE')
    created.remove(second['id'])
    assert request(f'/projects/{project_id}')['defaultEnvironmentId'] is None
    assert not any(row['isDefault'] for row in request(f'/projects/{project_id}/environment-profiles'))
    print(json.dumps({'firstAutoDefault':True,'manualSwitch':True,'crossProjectRejected':True,'deletedDefaultCleared':True}))
finally:
    for environment_id in created:
        request(f'/projects/{project_id}/environment-profiles/{environment_id}', 'DELETE')
    request(f'/projects/{project_id}', 'DELETE')
