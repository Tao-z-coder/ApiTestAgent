import json
import os
import re
from pathlib import Path

import requests

root = Path('/data/Apitest')
env_path = Path('/etc/apitest/backend.env')
lines = dict(line.split('=', 1) for line in env_path.read_text().splitlines() if '=' in line and not line.startswith('#'))
key = lines.get('AI_API_KEY', '')
assert key.startswith('sk-') and len(key) > 20
environment_key = lines.get('APP_ENV_SECRET_KEY', '')
assert len(environment_key) > 40
paths = [*root.joinpath('ApiTest-Backend/src').rglob('*'), *root.joinpath('ApiTest-Frontend/src').rglob('*'),
         *root.joinpath('ApiTest-Frontend/dist').rglob('*'), *Path('/var/www/apitest/current').rglob('*')]
paths = [path for path in paths if path.is_file() and path.stat().st_size < 2_000_000]
matches = []
for path in paths:
    if key.encode() in path.read_bytes() or environment_key.encode() in path.read_bytes():
        matches.append(str(path))
assert not matches, matches
assert not Path('/etc/apitest/target-30004-bearer.tmp').exists()
assert (os.stat('/etc/apitest/portal-credentials').st_mode & 0o777) == 0o600
assert (os.stat('/etc/apitest/backend.env').st_mode & 0o777) == 0o640

session = requests.Session(); session.trust_env = False
plan = session.get('http://127.0.0.1:30012/api/plans/fa7a3efe-84e9-4ab6-9981-bfc522a04670', timeout=10).json()
assert not plan.get('network', {}).get('headers')
run = session.get('http://127.0.0.1:30012/api/runs/60c1d89f-dcb9-463e-abc7-bfe4c44f07da', timeout=10).json()
report_dir = Path(run['reportDir'])
report_text = ''.join(path.read_text(errors='ignore') for path in report_dir.rglob('*') if path.is_file() and path.stat().st_size < 2_000_000)
assert not re.search(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', report_text)
assert key not in report_text
result = {'keyConfigured': True, 'environmentEncryptionKeyConfigured': True,
          'keyInSourceOrFrontend': False, 'targetTokenTempFileRemoved': True,
          'targetPlanHeadersRemoved': True, 'targetReportJwtCount': 0,
          'portalCredentialMode': '0600', 'backendEnvMode': '0640'}
Path('/data/Apitest/e2e/enterprise-secret-result.json').write_text(json.dumps(result, indent=2))
print(json.dumps(result))
