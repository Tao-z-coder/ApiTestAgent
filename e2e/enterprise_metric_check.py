import requests

base = 'http://127.0.0.1:30012/api/projects/ffa52ca7-ab26-4b8e-9851-4b9fa0352080/overview'
response = requests.get(base, timeout=10)
assert response.status_code == 200
metrics = response.json()
assert metrics['documentCount'] == 2
assert metrics['operationCount'] == 24, metrics  # latest document version only
assert metrics['defectCount'] >= 1 and metrics['openDefectCount'] >= 1, metrics
print({'documentVersions': metrics['documentCount'], 'uniqueCurrentOperations': metrics['operationCount'],
       'defects': metrics['defectCount'], 'openDefects': metrics['openDefectCount']})
