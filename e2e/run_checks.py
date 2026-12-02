"""Run real HTTP end-to-end checks against the deployed platform and fixture API."""
import json
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

from fixture_api import spec

BASE = "http://127.0.0.1:30002"
TARGET = "http://127.0.0.1:19090"
HERE = Path(__file__).parent
results = []
evidence = {}


def call(method, path, data=None, headers=None):
    body = data
    hdr = headers or {}
    if isinstance(data, (dict, list)):
        body = json.dumps(data).encode()
        hdr = {**hdr, "Content-Type": "application/json"}
    request = urllib.request.Request(BASE + path, data=body, headers=hdr, method=method)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, response.read(), dict(response.headers)
    except urllib.error.HTTPError as error:
        return error.code, error.read(), dict(error.headers)


def as_json(response):
    return json.loads(response[1])


def check(name, fn):
    try:
        detail = fn()
        results.append({"name": name, "status": "PASS", "detail": detail})
        print("PASS", name, detail)
    except Exception as error:
        results.append({"name": name, "status": "FAIL", "detail": str(error)})
        print("FAIL", name, error)


def expect(condition, detail):
    if not condition:
        raise AssertionError(detail)


def multipart(filename, data):
    boundary = uuid.uuid4().hex
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
            "Content-Type: application/octet-stream\r\n\r\n").encode() + data + f"\r\n--{boundary}--\r\n".encode()
    return body, {"Content-Type": f"multipart/form-data; boundary={boundary}"}


def create_plan(name, schema, **extra):
    status, body, _ = call("POST", "/api/plans", {"name": name, "schema": schema, **extra})
    expect(status == 201, f"plan HTTP {status}: {body[:300]!r}")
    return json.loads(body)


def start_run(plan_id):
    status, body, _ = call("POST", "/api/runs", {"planId": plan_id})
    expect(status == 201, f"run HTTP {status}: {body[:300]!r}")
    return json.loads(body)["runId"]


def wait_run(run_id, seconds=45):
    deadline = time.monotonic() + seconds
    seen = []
    while time.monotonic() < deadline:
        status, body, _ = call("GET", "/api/runs/" + run_id)
        expect(status == 200, f"run lookup HTTP {status}")
        run = json.loads(body)
        seen.append(run["status"])
        if run["status"] not in ("queued", "running"):
            return run, seen
        time.sleep(0.4)
    raise AssertionError(f"run {run_id} did not finish: {seen[-5:]}")


check("page_and_api", lambda: (
    expect(call("GET", "/")[0] == 200, "page unavailable"),
    expect(call("GET", "/api/overview/metrics")[0] == 200, "metrics unavailable"),
    "HTML and metrics 200"
)[-1])

def import_url():
    response = call("POST", "/api/schema/operations", {"url": TARGET + "/openapi-pass.json"})
    operations = as_json(response)
    expect(response[0] == 200 and len(operations) == 2, str(response[:2]))
    item = next(op for op in operations if op["operationId"] == "getItem")
    expect(item["parameters"][0]["name"] == "id" and item["parameters"][0]["type"] == "integer", str(item))
    evidence["urlOperations"] = operations
    return "2 operations, path integer parameter recognized"
check("url_import_and_parameters", import_url)

def upload_json():
    data = json.dumps(spec("pass")).encode()
    (HERE / "openapi-pass.json").write_bytes(data)
    body, headers = multipart("openapi-pass.json", data)
    response = call("POST", "/api/schema/upload", body, headers)
    expect(response[0] == 200, str(response[:2]))
    file_id = as_json(response)["fileId"]
    operations = as_json(call("GET", f"/api/schema/{file_id}/operations"))
    expect(len(operations) == 2, str(operations))
    evidence["fileId"] = file_id
    return file_id
check("file_upload_and_parse", upload_json)

def upload_yaml():
    data = b"swagger: '2.0'\ninfo:\n  title: Fixture\n  version: '1'\npaths:\n  /ping:\n    get:\n      operationId: ping\n      responses:\n        '200':\n          description: ok\n"
    body, headers = multipart("schema.yaml", data)
    response = call("POST", "/api/schema/upload", body, headers)
    expect(response[0] == 200, str(response[:2]))
    operations = as_json(call("GET", f"/api/schema/{as_json(response)['fileId']}/operations"))
    expect(operations[0]["operationId"] == "ping", str(operations))
    return "Swagger 2 YAML parsed"
check("yaml_swagger_upload", upload_yaml)

def invalid_docs():
    body, headers = multipart("invalid.json", b"{\"openapi\":\"3.0.3\",\"paths\":{}}")
    expect(call("POST", "/api/schema/upload", body, headers)[0] == 400, "invalid upload accepted")
    expect(call("POST", "/api/schema/operations", {"url": "file:///etc/passwd"})[0] == 400, "file URL accepted")
    missing = call("POST", "/api/schema/operations", {"url": TARGET + "/missing.json"})
    expect(missing[0] == 502 and "Schema URL returned HTTP 404" in as_json(missing)["error"],
           "missing URL reason not reported")
    return "invalid file 400, invalid scheme 400, target 404 mapped to 502"
check("invalid_schema_inputs", invalid_docs)

def oversized_upload():
    body, headers = multipart("too-large.json", b"x" * (5 * 1024 * 1024 + 1))
    response = call("POST", "/api/schema/upload", body, headers)
    expect(response[0] in (400, 413), f"oversized upload HTTP {response[0]}")
    return f"5 MiB + 1 byte rejected with HTTP {response[0]}"
check("upload_size_boundary", oversized_upload)

def bad_requests():
    expect(call("POST", "/api/plans", {"name": "bad", "schema": {"type": "url", "url": ""}})[0] == 400, "blank URL accepted")
    expect(call("POST", "/api/runs", {"config": {"name": "bad", "schema": {"type": "file", "fileId": "../../x"}}})[0] == 400, "unsafe file ID accepted")
    expect(call("POST", "/api/runs", {"planId": "x", "config": {"name": "bad"}})[0] == 400, "both sources accepted")
    expect(call("POST", "/api/runs", {"planId": str(uuid.uuid4())})[0] == 404, "unknown plan not 404")
    return "validation 400, unknown plan 404"
check("plan_and_run_validation", bad_requests)

def plan_crud():
    plan = create_plan("E2E-CRUD-" + uuid.uuid4().hex[:6], {"type": "url", "url": TARGET + "/openapi-pass.json"})
    plan_id = plan["id"]
    expect(call("GET", "/api/plans/" + plan_id)[0] == 200, "created plan unreadable")
    cfg = as_json(call("GET", "/api/plans/" + plan_id))
    cfg["name"] += "-edited"
    expect(call("PUT", "/api/plans/" + plan_id, cfg)[0] == 200, "update failed")
    expect(as_json(call("GET", "/api/plans/" + plan_id))["name"].endswith("-edited"), "update not persisted")
    expect(call("DELETE", "/api/plans/" + plan_id)[0] == 204, "delete failed")
    expect(call("GET", "/api/plans/" + plan_id)[0] == 404, "deleted plan still exists")
    return plan_id
check("plan_create_read_update_delete", plan_crud)

def pass_run():
    plan = create_plan("E2E-suite-pass", {"type": "file", "fileId": evidence["fileId"]},
        baseUrl=TARGET, phases=["examples"], workers=1,
        generation={"mode": "positive", "maxExamples": 3}, report={"report": ["junit", "har"]})
    run_id = start_run(plan["id"])
    run, seen = wait_run(run_id)
    expect(run["status"] == "passed" and run["stats"]["passed"] == 2, str(run))
    cases = as_json(call("GET", f"/api/runs/{run_id}/cases"))
    expect(len(cases) == 2 and all(c["status"] == "passed" for c in cases), str(cases))
    junit = call("GET", f"/api/runs/{run_id}/artifacts/junit")
    har = call("GET", f"/api/runs/{run_id}/artifacts/har")
    expect(junit[0] == 200 and b"<testsuites" in junit[1], "JUnit missing")
    expect(har[0] == 200 and b'"log"' in har[1], "HAR missing")
    evidence["passRun"] = {"runId": run_id, "planId": plan["id"], "seen": seen, "stats": run["stats"], "caseCount": len(cases)}
    return f"run={run_id} status={run['status']} stats={run['stats']} transitions={seen}"
check("file_run_report_and_download", pass_run)

def failure_run():
    plan = create_plan("E2E-suite-500", {"type": "url", "url": TARGET + "/openapi-fail.json"},
        phases=["examples"], generation={"mode": "positive", "maxExamples": 3})
    run_id = start_run(plan["id"])
    run, seen = wait_run(run_id)
    cases = as_json(call("GET", f"/api/runs/{run_id}/cases?status=failed"))
    expect(run["status"] == "failed" and run["stats"]["failed"] >= 1, str(run))
    expect(cases and "Received: 500" in cases[0]["failureMessage"], str(cases))
    expect(cases[0]["testCaseIds"] and "curl -X GET" in cases[0]["failureMessage"], str(cases))
    evidence["failureRun"] = {"runId": run_id, "planId": plan["id"], "seen": seen, "stats": run["stats"],
                              "failureMessage": cases[0]["failureMessage"]}
    return f"run={run_id} status={run['status']} caseId={cases[0]['testCaseIds'][0]}"
check("server_error_detection_and_details", failure_run)

def reproduce():
    response = call("POST", "/api/reproduce", {"method": "GET", "url": TARGET + "/buggy/3"})
    result = as_json(response)
    expect(response[0] == 200 and result["status"] == 500, str(response[:2]))
    expect("deliberate fixture failure" in result["body"], str(result))
    expect(call("POST", "/api/reproduce", {"method": "GET", "url": "file:///etc/passwd"})[0] == 400,
           "invalid reproduction URL accepted")
    return "HTTP target returned 500 with response body; file URL rejected"
check("reproduction_request", reproduce)

def auth_run():
    schema = {"type": "url", "url": TARGET + "/openapi-auth.json"}
    plan = create_plan("E2E-auth-header", schema, phases=["coverage"],
        network={"headers": [{"name": "X-Test-Token", "value": "fixture-secret"}]},
        generation={"mode": "positive", "maxExamples": 2})
    run_id = start_run(plan["id"])
    run, _ = wait_run(run_id)
    expect(run["status"] == "passed" and run["stats"]["passed"] >= 1, str(run))
    target_requests = [json.loads(line) for line in (HERE / "target-requests.jsonl").read_text().splitlines()]
    expect(any(item["path"] == "/secure" and item.get("token") for item in target_requests),
           "authenticated target request was not observed")
    evidence["authRun"] = {"runId": run_id, "stats": run["stats"]}
    return f"run={run_id} passed={run['stats']['passed']}"
check("configured_auth_header", auth_run)

def missing_auth_run():
    plan = create_plan("E2E-missing-auth", {"type": "url", "url": TARGET + "/openapi-auth.json"},
        phases=["coverage"], generation={"mode": "positive", "maxExamples": 2})
    run_id = start_run(plan["id"])
    run, seen = wait_run(run_id)
    expect(run["status"] in ("failed", "error"), str(run))
    expect("401" in (run.get("logTail") or "") or "auth" in (run.get("logTail") or "").lower(),
           "auth problem not visible")
    evidence["missingAuthRun"] = {"runId": run_id, "seen": seen, "status": run["status"]}
    return f"run={run_id} status={run['status']}"
check("missing_auth_handling", missing_auth_run)

def timeout_run():
    plan = create_plan("E2E-request-timeout", {"type": "url", "url": TARGET + "/openapi-timeout.json"},
        phases=["examples"], generation={"mode": "positive", "maxExamples": 2},
        network={"requestTimeout": 0.2})
    run_id = start_run(plan["id"])
    run, seen = wait_run(run_id, 45)
    expect(run["status"] in ("failed", "error"), str(run))
    expect("timeout" in (run.get("logTail") or "").lower() or "timed out" in (run.get("logTail") or "").lower(),
           "timeout not visible in log")
    evidence["timeoutRun"] = {"runId": run_id, "seen": seen, "status": run["status"], "stats": run["stats"]}
    return f"run={run_id} status={run['status']} transitions={seen}"
check("target_timeout_handling", timeout_run)

def bad_target_run():
    plan = create_plan("E2E-bad-target", {"type": "url", "url": "http://127.0.0.1:19099/openapi.json"},
        phases=["examples"], generation={"mode": "positive", "maxExamples": 2})
    run_id = start_run(plan["id"])
    run, seen = wait_run(run_id, 35)
    expect(run["status"] == "error", str(run))
    expect("connection" in (run.get("logTail") or "").lower() or "failed" in (run.get("logTail") or "").lower(),
           "target connection error not visible")
    evidence["badTargetRun"] = {"runId": run_id, "seen": seen, "status": run["status"]}
    return f"run={run_id} status=error"
check("unreachable_target_handling", bad_target_run)

def fuzz_generation():
    before = len((HERE / "target-requests.jsonl").read_text().splitlines())
    plan = create_plan("E2E-boundary-mutation", {"type": "url", "url": TARGET + "/openapi-pass.json"},
        phases=["coverage", "fuzzing"], filters={"includeOperationId": ["getItem"]},
        generation={"mode": "all", "maxExamples": 5, "seed": 42})
    run_id = start_run(plan["id"])
    run, seen = wait_run(run_id, 45)
    log = run.get("logTail") or ""
    target_requests = [json.loads(line) for line in (HERE / "target-requests.jsonl").read_text().splitlines()[before:]]
    paths = sorted({item["path"] for item in target_requests if item["path"].startswith("/items/")})
    expect(run["status"] in ("passed", "failed"), str(run))
    expect(len(target_requests) >= 3 and len(paths) >= 2, f"no varied target inputs: {paths}")
    expect("Coverage" in log and "Fuzzing" in log, f"phases absent: {log[-400:]}")
    evidence["fuzzRun"] = {"runId": run_id, "status": run["status"], "seen": seen,
                           "newTargetRequests": len(target_requests), "paths": paths[:12], "stats": run["stats"]}
    return f"run={run_id} status={run['status']} HTTP requests={len(target_requests)} varied paths={len(paths)}"
check("coverage_fuzzing_and_boundary_inputs", fuzz_generation)

def concurrent_runs():
    plan = create_plan("E2E-concurrent", {"type": "url", "url": TARGET + "/openapi-pass.json"},
        phases=["examples"], filters={"includeOperationId": ["getItem"]},
        generation={"mode": "positive", "maxExamples": 2})
    ids = [start_run(plan["id"]), start_run(plan["id"])]
    expect(ids[0] != ids[1], "run IDs collided")
    runs = [wait_run(run_id)[0] for run_id in ids]
    expect(all(run["status"] == "passed" for run in runs), str(runs))
    evidence["concurrentRuns"] = ids
    return f"independent runs {ids[0]} and {ids[1]}"
check("concurrent_execution", concurrent_runs)

def final_metrics():
    metrics = as_json(call("GET", "/api/overview/metrics"))
    expect(metrics["totalRuns"] >= 10 and metrics["totalTests"] >= 7, str(metrics))
    expect(call("GET", "/api/runs/" + str(uuid.uuid4()))[0] == 404, "missing run not 404")
    evidence["finalMetrics"] = metrics
    return str(metrics)
check("metrics_and_missing_run", final_metrics)

target_log = HERE / "target-requests.jsonl"
if target_log.exists():
    requests = [json.loads(line) for line in target_log.read_text().splitlines()]
    evidence["targetRequestCount"] = len(requests)
    evidence["targetMethods"] = sorted({item["method"] for item in requests})

summary = {"total": len(results), "passed": sum(item["status"] == "PASS" for item in results),
           "failed": sum(item["status"] == "FAIL" for item in results), "blocked": 0}
output = {"summary": summary, "results": results, "evidence": evidence}
(HERE / "results.json").write_text(json.dumps(output, ensure_ascii=False, indent=2))
print("SUMMARY", summary)
raise SystemExit(0 if summary["failed"] == 0 else 1)
