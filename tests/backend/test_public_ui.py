from fastapi.testclient import TestClient
from app.main import app


def test_public_entry():
    c=TestClient(app)
    assert "Open Workspace" in c.get("/").text
    assert c.get("/vendor/tailwind-3.4.17.js").status_code==200
    text="We need five pages. We need eight pages. Use Stripe."
    r=c.post("/api/v1/analyze",json={"raw_text":text}).json()
    assert r["conflicts"] and r["requirements"]
    for x in r["requirements"]:
        if x["status"]=="confirmed":
            assert text[x["evidence_start"]:x["evidence_end"]]==x["evidence_quote"]
    out=c.post("/api/v1/scope-check",json={"new_request":"New reports","confirmed_requirements":["Client login"]}).json()
    assert out["classification"]=="out_of_scope"
