"""Exercise the real HTTP handler using in-memory streams and no network."""
import io
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from backend.app import main


class Socket:
    def __init__(self, data):
        self.data = data
        self.output = io.BytesIO()

    def makefile(self, *args):
        return io.BytesIO(self.data)

    def sendall(self, data):
        self.output.write(data)


class GatewayTests(unittest.TestCase):
    def request(self, route, body=None, origin="http://127.0.0.1:8765"):
        data = json.dumps(body).encode() if body is not None else b""
        headers = [f"{'POST' if body is not None else 'GET'} {route} HTTP/1.0",
                   "Host: 127.0.0.1:8765", f"Origin: {origin}",
                   "Content-Type: application/json", f"Content-Length: {len(data)}"]
        sock = Socket(("\r\n".join(headers) + "\r\n\r\n").encode() + data)
        with patch.object(main.Handler, "log_message"):
            main.Handler(sock, ("127.0.0.1", 30000), SimpleNamespace(server_port=8765))
        head, content = sock.output.getvalue().split(b"\r\n\r\n", 1)
        return int(head.split()[1]), content

    def test_readiness_and_frontend(self):
        with TemporaryDirectory() as temp, patch.object(main, "ROOT", Path(temp)):
            self.assertEqual(self.request("/healthz")[0], 503)
            (Path(temp) / "index.html").write_text("studio")
            self.assertEqual(self.request("/"), (200, b"studio"))
            code, body = self.request("/healthz")
            self.assertEqual((code, json.loads(body)), (200, {"status": "ready"}))

    def test_missing_provider_key(self):
        with patch.dict(os.environ, {"OPENAI_API_KEY": ""}):
            code, body = self.request("/api/generate", {"prompt": "Build a list"})
        self.assertEqual(code, 503)
        self.assertIn("OPENAI_API_KEY", json.loads(body)["error"])

    def test_foreign_origin(self):
        with patch.object(main, "generate") as generate:
            self.assertEqual(self.request("/api/generate", {}, "http://other.test")[0], 403)
            generate.assert_not_called()

    def test_provider_response_forwarding(self):
        result = {"plan": ["Add a list"], "changes": {"index.html": "<ul></ul>"}}
        with patch.object(main, "generate", return_value=result):
            code, body = self.request("/api/generate", {"prompt": "Build a list"})
        self.assertEqual((code, json.loads(body)), (200, result))


class FastAPITests(unittest.TestCase):
    def test_health_validation_and_generation_aliases(self):
        from fastapi.testclient import TestClient

        with TemporaryDirectory() as temp, patch.object(main, "ROOT", Path(temp)):
            (Path(temp) / "index.html").write_text("studio")
            client = TestClient(main.create_app(), base_url="http://127.0.0.1:8765")
            headers = {"Origin": "http://127.0.0.1:8765"}
            self.assertEqual(client.get("/healthz").json(), {"status": "ready"})
            self.assertEqual(client.post("/analyze", json={}, headers=headers).status_code, 422)
            result = {"plan": ["Build"], "changes": {"index.html": "<main>App</main>"}}
            with patch.object(main, "generate", return_value=result) as generate:
                for route in ("/api/generate", "/generate"):
                    response = client.post(route, json={"prompt": "Approved scope", "stage": "brief"}, headers=headers)
                    self.assertEqual(response.json(), result)
                self.assertEqual(generate.call_args.args[0]["stage"], "brief")

    def test_analysis_requires_exact_evidence(self):
        from fastapi.testclient import TestClient

        result = {"readiness_score": 50, "readiness_status": "Needs Clarification",
                  "requirements": [{"id": "R1", "title": "Menu", "description": "Menu",
                                    "status": "confirmed", "verbatim_quote": "Add a menu"},
                                   {"id": "R2", "title": "Booking", "description": "Booking",
                                    "status": "confirmed", "verbatim_quote": "Add booking"}],
                  "conflicts": [], "brief": [], "checklist": [], "clarification_questions": []}
        client = TestClient(main.create_app(), base_url="http://127.0.0.1:8765")
        with patch.object(main, "model_response", return_value=result):
            response = client.post("/analyze", json={"text": "🍵 Add a menu"},
                                   headers={"Origin": "http://127.0.0.1:8765"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["requirements"][0]["start_offset"], 3)
        self.assertEqual(response.json()["requirements"][1]["status"], "unclear")
        self.assertEqual([item["id"] for item in response.json()["brief"]], ["R1"])
