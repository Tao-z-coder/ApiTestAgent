"""Verify a real in-flight Schemathesis run is reconciled after backend restart."""
import json
import subprocess
import time
import urllib.request

BASE = "http://127.0.0.1:30002"


def request(method, path, data=None):
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(BASE + path, data=body,
                                 headers={"Content-Type": "application/json"} if body else {}, method=method)
    with urllib.request.urlopen(req, timeout=5) as response:
        return json.load(response)


plan = request("POST", "/api/plans", {
    "name": "E2E-restart-recovery",
    "schema": {"type": "url", "url": "http://127.0.0.1:19090/openapi-timeout.json"},
    "phases": ["coverage", "fuzzing"],
    "generation": {"mode": "positive", "maxExamples": 50},
    "network": {"requestTimeout": 3.0},
})
run_id = request("POST", "/api/runs", {"planId": plan["id"]})["runId"]
for _ in range(30):
    before = request("GET", "/api/runs/" + run_id)
    if before["status"] == "running":
        break
    time.sleep(0.1)
assert before["status"] == "running", before
print("before", run_id, before["status"])
subprocess.run(["systemctl", "kill", "-s", "SIGKILL", "--kill-who=main", "apitest-backend"], check=True)
for _ in range(40):
    try:
        after = request("GET", "/api/runs/" + run_id)
        if after["status"] != "running":
            break
    except Exception:
        pass
    time.sleep(0.25)
else:
    raise AssertionError("backend did not become ready")
print("after", run_id, after["status"], (after.get("logTail") or "")[-160:])
assert after["status"] == "error", after
assert "restarted" in (after.get("logTail") or "").lower(), after
