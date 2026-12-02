"""Exercise real project CRUD without retaining disposable test records."""
import json
import time
import urllib.error
import urllib.request

BASE = 'http://127.0.0.1:30002'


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


status, projects = call('GET', '/api/projects')
assert status == 200 and isinstance(projects, list), (status, projects)
name = f'E2E 项目 CRUD {time.time_ns()}'
status, project = call('POST', '/api/projects', {'name': name, 'description': '项目 CRUD 回归'})
assert status == 201 and project['name'] == name, (status, project)
project_id = project['id']
assert call('GET', '/api/projects/' + project_id)[1]['name'] == name
status, updated = call('PUT', '/api/projects/' + project_id, {'name': name, 'description': '已更新'})
assert status == 200 and updated['description'] == '已更新'
status, overview = call('GET', '/api/projects/' + project_id + '/overview')
assert status == 200 and overview['documentCount'] == 0 and overview['planCount'] == 0, (status, overview)
assert call('DELETE', '/api/projects/' + project_id)[0] == 204
assert call('GET', '/api/projects/' + project_id)[0] == 404
print(json.dumps({'projectCrud': 'passed', 'projectId': project_id, 'listCountBefore': len(projects)}))
