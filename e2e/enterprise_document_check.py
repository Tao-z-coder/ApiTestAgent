"""Exercise project-scoped, immutable Swagger asset import and versioning."""
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = 'http://127.0.0.1:30002'


def call(method, path, data=None):
    body = json.dumps(data, ensure_ascii=False).encode() if data is not None else None
    request = urllib.request.Request(BASE + path, data=body,
        headers={'Content-Type': 'application/json'} if body else {}, method=method)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        raw = error.read()
        return error.code, json.loads(raw) if raw and raw.startswith(b'{') else None


name = f'TrainTicket 企业验收 {time.time_ns()}'
status, project = call('POST', '/api/projects', {'name': name, 'description': '项目、文档版本及安全测试范围验收'})
assert status == 201, (status, project)
project_id = project['id']
Path('/data/Apitest/e2e/enterprise-project-id.txt').write_text(project_id)
status, doc = call('POST', f'/api/projects/{project_id}/documents/import-url', {
    'name': 'TrainTicket Travel Swagger',
    'url': 'http://152.136.19.189:30004/v2/api-docs',
})
assert status == 201 and doc['versionNo'] == 1 and doc['operationCount'] == 24, (status, doc)
doc_id = doc['id']
Path('/data/Apitest/e2e/enterprise-document-id.txt').write_text(doc_id)
status, operations = call('GET', f'/api/projects/{project_id}/documents/{doc_id}/operations')
assert status == 200 and len(operations) == 24, (status, operations)
trip = next(item for item in operations if item['operationId'] == 'retrieveUsingGET')
status, detail = call('GET', f'/api/projects/{project_id}/documents/{doc_id}/operations/{trip["id"]}')
assert status == 200 and detail['path'].endswith('/{tripId}') and detail['parameters'], (status, detail)
assert detail['responses'], detail
status, refreshed = call('POST', f'/api/projects/{project_id}/documents/{doc_id}/refresh')
assert status == 201 and refreshed['versionNo'] == 2 and refreshed['id'] != doc_id, (status, refreshed)
status, docs = call('GET', f'/api/projects/{project_id}/documents')
assert status == 200 and len(docs) == 2, (status, docs)
status, overview = call('GET', f'/api/projects/{project_id}/overview')
assert status == 200 and overview['documentCount'] == 2 and overview['operationCount'] == 24, (status, overview)
Path('/data/Apitest/e2e/enterprise-document-latest-id.txt').write_text(refreshed['id'])
print(json.dumps({'projectId': project_id, 'documentVersions': [doc_id, refreshed['id']],
                  'operationsPerVersion': 24, 'operationDetail': trip['operationId']}))
