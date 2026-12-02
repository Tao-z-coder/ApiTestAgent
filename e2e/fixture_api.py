"""Local HTTP API used as the real target of platform end-to-end tests."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import base64
import json
import os
import re
import time
from pathlib import Path

LOG = Path(__file__).with_name("target-requests.jsonl")
FIX_BUG = os.getenv("APITEST_FIX_BUG") == "1"
PORT = int(os.getenv("APITEST_FIXTURE_PORT", "19090"))
BASE = {
    "openapi": "3.0.3",
    "info": {"title": "API fuzzing fixture", "version": "1.0.0"},
    "servers": [{"url": "http://127.0.0.1:19090"}],
}
ITEM = {
    "get": {
        "operationId": "getItem", "summary": "Read item", "tags": ["items"],
        "parameters": [{"name": "id", "in": "path", "required": True,
                        "schema": {"type": "integer", "minimum": 1, "maximum": 5},
                        "example": 1}],
        "responses": {
            "200": {"description": "found", "content": {"application/json": {
                "schema": {"type": "object", "required": ["id"],
                           "properties": {"id": {"type": "integer"}}}}}},
            "400": {"description": "invalid ID"},
        },
    }
}
ECHO = {
    "post": {
        "operationId": "echoValue", "summary": "Echo value", "tags": ["items"],
        "requestBody": {"required": True, "content": {"application/json": {
            "schema": {"type": "object", "required": ["value"],
                       "properties": {"value": {"type": "string", "minLength": 1, "maxLength": 8}},
                       "additionalProperties": False},
            "example": {"value": "hello"}}}},
        "responses": {"200": {"description": "echo", "content": {"application/json": {
            "schema": {"type": "object", "required": ["value"],
                       "properties": {"value": {"type": "string"}}}}}},
                      "422": {"description": "invalid input"}},
    }
}


def spec(kind):
    paths = {"/items/{id}": ITEM, "/echo": ECHO}
    if kind == "fail":
        paths = {"/buggy/{id}": json.loads(json.dumps(ITEM))}
        paths["/buggy/{id}"]["get"]["operationId"] = "getBuggyItem"
        paths["/buggy/{id}"]["get"]["parameters"][0]["example"] = 3
    elif kind == "auth":
        paths = {"/secure": {"get": {
            "operationId": "getSecure", "responses": {"200": {"description": "ok"}},
            "security": [{"token": []}]}}}
    elif kind == "timeout":
        paths = {"/slow": {"get": {
            "operationId": "getSlow", "responses": {"200": {"description": "ok"}}}}}
    elif kind == "bearer":
        paths = {"/bearer": {"get": {
            "operationId": "getBearer", "responses": {"200": {"description": "ok"}, "401": {"description": "unauthorized"}},
            "security": [{"bearer": []}]}}}
    elif kind == "basic":
        paths = {"/basic": {"get": {
            "operationId": "getBasic", "responses": {"200": {"description": "ok"}, "401": {"description": "unauthorized"}},
            "security": [{"basic": []}]}}}
    return {**BASE, "paths": paths,
            "components": {"securitySchemes": {
                "token": {"type": "apiKey", "in": "header", "name": "X-Test-Token"},
                "bearer": {"type": "http", "scheme": "bearer"},
                "basic": {"type": "http", "scheme": "basic"}}}}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send_json(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        with LOG.open("a") as log:
            log.write(json.dumps({"method": "GET", "path": self.path,
                                  "token": bool(self.headers.get("X-Test-Token")),
                                  "accept": self.headers.get("Accept"),
                                  "at": time.time()}) + "\n")
        if self.path == "/health":
            return self.send_json(200, {"ok": True})
        m = re.fullmatch(r"/openapi-(pass|fail|auth|timeout|bearer|basic)\.json", self.path)
        if m:
            return self.send_json(200, spec(m.group(1)))
        m = re.fullmatch(r"/(items|buggy)/([^/?]+)", self.path)
        if m:
            try:
                value = int(m.group(2))
            except ValueError:
                return self.send_json(400, {"error": "invalid id"})
            if not 1 <= value <= 5:
                return self.send_json(400, {"error": "out of range"})
            if m.group(1) == "buggy" and value == 3 and not FIX_BUG:
                return self.send_json(500, {"error": "deliberate fixture failure"})
            return self.send_json(200, {"id": value})
        if self.path == "/secure":
            if self.headers.get("X-Test-Token") != "fixture-secret":
                return self.send_json(401, {"error": "unauthorized"})
            return self.send_json(200, {"ok": True})
        if self.path == "/bearer":
            if self.headers.get("Authorization") != "Bearer fixture-bearer-token":
                return self.send_json(401, {"error": "unauthorized"})
            return self.send_json(200, {"ok": True})
        if self.path == "/basic":
            expected = "Basic " + base64.b64encode(b"fixture-user:fixture-pass").decode()
            if self.headers.get("Authorization") != expected:
                return self.send_json(401, {"error": "unauthorized"})
            return self.send_json(200, {"ok": True})
        if self.path == "/slow":
            time.sleep(2)
            return self.send_json(200, {"ok": True})
        return self.send_json(404, {"error": "not found"})

    def do_POST(self):
        with LOG.open("a") as log:
            log.write(json.dumps({"method": "POST", "path": self.path, "at": time.time()}) + "\n")
        if self.path != "/echo":
            return self.send_json(404, {"error": "not found"})
        try:
            data = json.loads(self.rfile.read(int(self.headers.get("Content-Length", "0"))))
        except (ValueError, TypeError):
            return self.send_json(422, {"error": "invalid JSON"})
        if not isinstance(data, dict) or not isinstance(data.get("value"), str) or not 1 <= len(data["value"]) <= 8:
            return self.send_json(422, {"error": "invalid value"})
        return self.send_json(200, {"value": data["value"]})


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
