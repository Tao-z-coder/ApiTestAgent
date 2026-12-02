"""Exercise the installed stateful phase against an isolated real HTTP API."""
from __future__ import annotations

import json
import re
import subprocess
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen

ROOT = Path('/data/Apitest/e2e/stateful-capability')
CLI = '/data/Apitest/.runtime/bin/schemathesis'
ROOT.mkdir(parents=True, exist_ok=True)


def platform_run(base: str, report_dir: Path, buggy: bool) -> tuple[int, str, dict]:
    api_base = 'http://127.0.0.1:18082/api'

    def api(path: str, method='GET', body=None):
        data = json.dumps(body).encode() if body is not None else None
        headers = {'Content-Type': 'application/json'} if body is not None else {}
        if path == '/runs' and method == 'POST':
            headers['Idempotency-Key'] = 'stateful-probe-' + uuid.uuid4().hex
        request = Request(api_base + path, data=data, headers=headers, method=method)
        with urlopen(request, timeout=15) as response:
            raw = response.read()
            return json.loads(raw) if raw else None

    project = api('/projects', 'POST', {'name': '状态测试能力验收-' + uuid.uuid4().hex[:10]})
    pid = project['id']
    document = api(f'/projects/{pid}/documents/import-url', 'POST',
        {'name': '显式关联接口', 'url': base + '/openapi.json'})
    operations = api(f'/projects/{pid}/documents/{document["id"]}/operations')
    operation_ids = [operation['operationId'] for operation in operations]
    config = {
        'name': '状态测试：删除后读取' if buggy else '状态测试：健康链路',
        'projectId': pid, 'documentId': document['id'],
        'schema': {'type': 'file', 'fileId': document['fileId']},
        'baseUrl': base, 'workers': 1, 'phases': ['stateful'],
        'filters': {'includeOperationId': operation_ids},
        'network': {'requestTimeout': 3},
        'generation': {'mode': 'positive', 'maxExamples': 3},
        'report': {'report': ['junit', 'ndjson'], 'outputSanitize': True},
    }
    if buggy:
        config['maxFailures'] = 1
    plan = api(f'/projects/{pid}/plans', 'POST', config)
    started = api('/runs', 'POST', {'planId': plan['id']})
    rid = started['runId']
    for attempt in range(120):
        run = api('/runs/' + rid)
        if run['status'] not in ('queued', 'running'):
            break
        time.sleep(1)
    else:
        run = api('/runs/' + rid)
    cases = api(f'/runs/{rid}/cases') if run['status'] not in ('queued', 'running') else []
    report_dir.joinpath('platform-run.json').write_text(json.dumps({
        'projectId': pid, 'documentId': document['id'], 'operationIds': operation_ids,
        'planId': plan['id'], 'runId': rid, 'status': run['status'],
        'stats': run.get('stats'), 'generatedCases': run.get('generatedCases'),
        'caseStatuses': [case.get('status') for case in cases],
    }, indent=2))
    report_dir.joinpath('platform-cases.json').write_text(json.dumps(cases, indent=2))
    codes = sorted(set(code for case in cases for code in re.findall(r'ST\d{3}',
        case.get('failureMessage') or '')))
    return (0 if run['status'] == 'passed' else 1 if run['status'] == 'failed' else 2,
        run.get('logTail') or '', {'projectId': pid, 'planId': plan['id'], 'runId': rid,
            'runStatus': run['status'], 'runStats': run.get('stats'),
            'reportCaseCount': len(cases), 'reportFailureCodes': codes,
            'operationIds': operation_ids})


def run_case(name: str, keep_deleted_readable: bool, platform: bool = False) -> dict:
    events: list[dict] = []
    items: dict[int, dict] = {}
    next_id = 1

    class Handler(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *_):
            pass

        def answer(self, status: int, value: dict | None = None, location: str | None = None):
            raw = json.dumps(value).encode() if value is not None else b''
            self.send_response(status)
            if value is not None:
                self.send_header('Content-Type', 'application/json')
            if location is not None:
                self.send_header('Location', location)
            self.send_header('Content-Length', str(len(raw)))
            self.end_headers()
            if raw:
                self.wfile.write(raw)

        def do_GET(self):
            route = urlparse(self.path).path
            if route == '/openapi.json':
                self.answer(200, schema)
                return
            match = re.fullmatch(r'/items/(\d+)', route)
            if not match:
                self.answer(404, {'error': 'not found'})
                return
            item_id = int(match.group(1))
            item = items.get(item_id)
            status = 200 if item and (keep_deleted_readable or not item.get('deleted')) else 404
            events.append({'method': 'GET', 'id': item_id, 'status': status})
            self.answer(status, {'id': item_id, 'name': item['name']} if status == 200 else {'error': 'not found'})

        def do_POST(self):
            nonlocal next_id
            if urlparse(self.path).path != '/items':
                self.answer(404, {'error': 'not found'})
                return
            try:
                body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', '0'))))
            except (ValueError, TypeError):
                self.answer(400, {'error': 'bad json'})
                return
            if not isinstance(body, dict) or not isinstance(body.get('name'), str):
                self.answer(400, {'error': 'name required'})
                return
            item_id = next_id
            next_id += 1
            items[item_id] = {'name': body['name'], 'deleted': False}
            events.append({'method': 'POST', 'id': item_id, 'status': 201})
            self.answer(201, {'id': item_id, 'name': body['name']}, f'/items/{item_id}')

        def do_DELETE(self):
            match = re.fullmatch(r'/items/(\d+)', urlparse(self.path).path)
            if not match:
                self.answer(404, {'error': 'not found'})
                return
            item_id = int(match.group(1))
            item = items.get(item_id)
            if item is None or item['deleted']:
                events.append({'method': 'DELETE', 'id': item_id, 'status': 404})
                self.answer(404, {'error': 'not found'})
                return
            item['deleted'] = True
            events.append({'method': 'DELETE', 'id': item_id, 'status': 204})
            self.answer(204)

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    port = server.server_address[1]
    base = f'http://127.0.0.1:{port}'
    schema = {
        'openapi': '3.0.3', 'info': {'title': 'Stateful capability probe', 'version': '1.0'},
        'servers': [{'url': base}],
        'paths': {
            '/items': {'post': {
                'operationId': 'createItem',
                'requestBody': {'required': True, 'content': {'application/json': {
                    'schema': {'type': 'object', 'required': ['name'], 'properties': {
                        'name': {'type': 'string', 'minLength': 1, 'maxLength': 8}}},
                    'example': {'name': 'hello'}}}},
                'responses': {'201': {'description': 'Created', 'headers': {
                    'Location': {'schema': {'type': 'string'}}},
                    'content': {'application/json': {'schema': {'type': 'object',
                        'required': ['id', 'name'], 'properties': {
                            'id': {'type': 'integer'}, 'name': {'type': 'string'}}}}},
                    'links': {
                        'GetCreated': {'operationId': 'getItem', 'parameters': {'id': '$response.body#/id'}},
                        'DeleteCreated': {'operationId': 'deleteItem', 'parameters': {'id': '$response.body#/id'}},
                    }}}}},
            '/items/{id}': {
                'parameters': [{'name': 'id', 'in': 'path', 'required': True,
                    'schema': {'type': 'integer', 'minimum': 1}}],
                'get': {'operationId': 'getItem', 'responses': {
                    '200': {'description': 'Found', 'content': {'application/json': {'schema': {
                        'type': 'object', 'required': ['id', 'name'], 'properties': {
                            'id': {'type': 'integer'}, 'name': {'type': 'string'}}}}}},
                    '404': {'description': 'Missing'}}},
                'delete': {'operationId': 'deleteItem', 'responses': {
                    '204': {'description': 'Deleted', 'links': {
                        'GetAfterDelete': {'operationId': 'getItem', 'parameters': {'id': '$request.path.id'}}}},
                    '404': {'description': 'Missing'}}},
            },
        },
    }
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    report_dir = ROOT / name
    report_dir.mkdir(exist_ok=True)
    command = [CLI, 'run', f'{base}/openapi.json', '--url', base,
        '--phases', 'stateful', '--mode', 'positive', '--max-examples', '12',
        '--max-time', '10', '--checks', 'all', '--report', 'junit,ndjson',
        '--report-dir', str(report_dir), '--output-sanitize', 'true']
    try:
        if platform:
            exit_code, output, platform_result = platform_run(base, report_dir, keep_deleted_readable)
        else:
            result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                text=True, timeout=40, check=False)
            exit_code, output, platform_result = result.returncode, result.stdout, {}
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)
    if not platform:
        (report_dir / 'cli-output.txt').write_text(output)
    (report_dir / 'requests.json').write_text(json.dumps(events, indent=2))
    created = {event['id'] for event in events if event['method'] == 'POST' and event['status'] == 201}
    linked_get = sum(1 for event in events if event['method'] == 'GET' and event['id'] in created)
    linked_delete = sum(1 for event in events if event['method'] == 'DELETE' and event['id'] in created)
    after_delete = 0
    deleted_ids: set[int] = set()
    for event in events:
        if event['method'] == 'DELETE' and event['status'] == 204:
            deleted_ids.add(event['id'])
        if event['method'] == 'GET' and event['id'] in deleted_ids:
            after_delete += 1
    summary = {
        'case': name, 'exitCode': exit_code, 'created': len(created),
        'linkedGet': linked_get, 'linkedDelete': linked_delete,
        'getAfterDelete': after_delete, 'statusCodes': sorted(set(re.findall(r'ST\d{3}', output))),
        'missingLinks': 'Missing Open API links' in output,
        'reportFiles': sorted(path.name for path in report_dir.rglob('*') if path.is_file()),
        **platform_result,
    }
    (report_dir / 'summary.json').write_text(json.dumps(summary, indent=2))
    return summary


if __name__ == '__main__':
    if '--platform' in sys.argv:
        print(json.dumps([run_case('platform-healthy', False, True),
            run_case('platform-use-after-delete', True, True)], indent=2))
    else:
        print(json.dumps([run_case('healthy', False), run_case('use-after-delete', True)], indent=2))
