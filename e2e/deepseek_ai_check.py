"""Invoke the deployed AI SSE endpoint with one real, sanitized failure case."""
import json
import urllib.request
from pathlib import Path

BASE = 'http://127.0.0.1:30002'
ROOT = Path('/data/Apitest/e2e')
RUN = (ROOT / 'enterprise-linked-auth-run-id.txt').read_text().strip()

with urllib.request.urlopen(BASE + '/api/ai/status', timeout=5) as response:
    status = json.load(response)
assert status == {'keyConfigured': True, 'baseUrl': 'https://api.deepseek.com', 'model': 'deepseek-flash'}
with urllib.request.urlopen(BASE + '/api/runs/' + RUN + '/cases?status=failed', timeout=10) as response:
    cases = json.load(response)
assert cases and cases[0]['failureMessage']
case = cases[0]
payload = {
    'method': case['method'], 'path': case['path'],
    'failureMessage': case['failureMessage'][:7000],
    'testCaseId': (case.get('testCaseIds') or [None])[0],
    'failureType': 'failure',
}
request = urllib.request.Request(BASE + '/api/ai/analyze-failure',
    data=json.dumps(payload, ensure_ascii=False).encode(),
    headers={'Content-Type': 'application/json', 'Accept': 'text/event-stream'})
events = []
chunks = []
current = ''
with urllib.request.urlopen(request, timeout=120) as response:
    assert response.status == 200 and 'text/event-stream' in response.headers['Content-Type']
    for raw in response:
        line = raw.decode('utf-8').strip()
        if line.startswith('event:'):
            current = line[6:].strip()
            events.append(current)
        elif line.startswith('data:'):
            data = json.loads(line[5:].strip())
            if current == 'chunk' and data.get('content'):
                chunks.append(data['content'])
            elif current == 'error':
                raise AssertionError('AI SSE error: ' + data.get('error', 'unknown'))
text = ''.join(chunks)
assert chunks and len(text) > 50 and 'done' in events, (events, text[:200])
(ROOT / 'deepseek-analysis-result.md').write_text(text)
summary = {'runId': RUN, 'caseId': payload['testCaseId'], 'model': status['model'],
           'sseChunks': len(chunks), 'characters': len(text), 'done': True,
           'resultFile': str(ROOT / 'deepseek-analysis-result.md')}
(ROOT / 'deepseek-analysis-summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2))
print(json.dumps(summary, ensure_ascii=False))
