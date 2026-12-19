"""Regression tests covering every P0/P1 mistake identified in the Round 3 audit."""
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(ROOT / "backend") not in sys.path:
    sys.path.insert(0, str(ROOT / "backend"))

from fastapi import HTTPException
from app.services.analysis_service import analyze_messages, analyze_request
from app.api.round3 import (
    Action,
    Sheet,
    Sources,
    act,
    create,
    extract,
    price,
    read,
)
from app.api.routes import WebIntake, web_analysis, web_scope
from ai.services.pipeline import run_pipeline


def _with_temp_db(fn):
    with tempfile.TemporaryDirectory() as tmp:
        old = os.environ.get("CF_SQLITE")
        os.environ["CF_SQLITE"] = str(Path(tmp) / "audit.db")
        try:
            fn()
        finally:
            if old is None:
                os.environ.pop("CF_SQLITE", None)
            else:
                os.environ["CF_SQLITE"] = old


def test_t05_exclusions_preserved_not_integrations():
    res = analyze_request("We need an online store. No Stripe. Do not add login.")
    titles = [r["title"].lower() for r in res["requirements"]]
    assert any("exclude stripe" in t for t in titles), titles
    assert not any(t.startswith("stripe payment") for t in titles), titles
    assert any("exclude user accounts" in t for t in titles), titles
    assert not any(t == "user accounts and roles" for t in titles), titles
    # Payment methods should remain missing since Stripe was excluded
    assert any(r["title"] == "Payment methods" and r["status"] == "missing" for r in res["requirements"])


def test_zero_pages_rejected_as_invalid():
    res = analyze_request("Build a website with 0 pages and zero pages.")
    page_reqs = [r for r in res["requirements"] if r["title"] == "Page count"]
    assert page_reqs
    for r in page_reqs:
        assert r["status"] == "unclear", r
        assert "invalid" in r["reason"].lower() or "zero" in r["description"].lower(), r


def test_t04_phase_two_no_false_conflict():
    msgs = ["Five pages at launch.", "Phase two will have eight pages."]
    res = analyze_messages(msgs)
    assert not any("page" in c["title"].lower() for c in res["conflicts"]), res["conflicts"]
    items = extract(msgs)
    assert not any(x["field"] == "Pages" and x["status"] == "Conflict" for x in items), items


def test_t06_equivalent_currency_no_false_conflict():
    msgs = [
        "Budget is INR 50,000 for launch.",
        "Budget is ₹50000.00 and Rs. 50,000 and ₹50k.",
    ]
    res = analyze_messages(msgs)
    assert not any("budget" in c["title"].lower() for c in res["conflicts"]), res["conflicts"]
    items = extract(msgs)
    assert not any(x["field"] == "Budget" and x["status"] == "Conflict" for x in items), items


def test_t03_store_demo_two_conflicts_with_exact_quotes():
    s1 = "We need an online store with five pages, Stripe payments, a budget of INR 50,000 and no customer login."
    s2 = "The launch website should have eight pages and customer accounts. We want it to look modern and launch next month."
    items = extract([s1, s2])
    conflicts = [x for x in items if x["status"] == "Conflict"]
    assert {x["field"] for x in conflicts} == {"Pages", "Login"}, conflicts
    for item in items:
        for ref in item["refs"]:
            src = [s1, s2][ref["source"]]
            assert src[ref["start"]:ref["end"]] == ref["quote"]


def test_t11_pricing_quantity_validation():
    base = dict(kind="Addition", currency="INR", low=2, high=3, rate=1000, capacity=3)
    # 3 additional product pages with units=1 MUST fail
    try:
        price(Sheet(request="Add three additional product pages", units=1, **base))
        raise AssertionError("Expected HTTP 422 for mismatched units")
    except HTTPException as exc:
        assert exc.status_code == 422
    # Singular "Add a page" with units=2 MUST fail
    try:
        price(Sheet(request="Add a page", units=2, **base))
        raise AssertionError("Expected HTTP 422 for singular page mismatch")
    except HTTPException as exc:
        assert exc.status_code == 422
    # Correct units=3 succeeds with exact expected arithmetic
    out = price(Sheet(request="Add three additional product pages", units=3, **base))
    assert out == "6–9 h · INR 6,000.00–9,000.00 · 2–3 working days", out


def test_t07_t08_t09_t10_full_versioning_and_decisions_update():
    def scenario():
        s1 = "We need an online store with five pages, Stripe payments, a budget of INR 50,000 and no customer login."
        s2 = "The launch website should have eight pages and customer accounts. We want it to look modern and launch next month."
        created = create(Sources(sources=[s1, s2], demo=True, names=["Source A", "Source B"]), cf_session="")
        owner_tok, rev_tok = created["owner"], created["reviewer"]
        p = created["state"]

        # Approve all items explicitly as reviewer
        answers = {
            "Pages": "5 pages",
            "Login": "Exclude login",
            "Payments": "Include Stripe",
            "Budget": "INR 50000",
            "Deadline": "Deferred",
            "Asset owner": "Client",
            "Style": "WCAG AA minimal design",
            "Product": "Online store",
        }
        for item in p["items"]:
            ans = answers.get(item["field"], "Confirmed")
            p = act(Action(rev=p["rev"], action="draft", item=item["id"], answer=ans), token=owner_tok, cf_session="")
            # Owner cannot self-approve (T09)
            try:
                act(Action(rev=p["rev"], action="approve", item=item["id"], answer=ans), token=owner_tok, cf_session="")
                raise AssertionError("Owner should not approve")
            except HTTPException as exc:
                assert exc.status_code == 403
            p = act(Action(rev=p["rev"], action="approve", item=item["id"], answer=ans, actor="Judge"), token=rev_tok, cf_session="")

        # Lock v1.0
        p = act(Action(rev=p["rev"], action="lock"), token=owner_tok, cf_session="")
        assert len(p["versions"]) == 1
        assert "Pages (Launch) — 5 pages" in p["versions"][0]["lines"]

        # Propose + reject amendment leaves v1.0 untouched (T10)
        sheet3 = Sheet(request="Add three additional product pages", kind="Addition", currency="INR", units=3, low=2, high=3, rate=1000, capacity=3)
        p = act(Action(rev=p["rev"], action="propose", sheet=sheet3), token=owner_tok, cf_session="")
        p = act(Action(rev=p["rev"], action="reject", actor="Judge"), token=rev_tok, cf_session="")
        assert len(p["versions"]) == 1

        # Propose + accept with idempotent request_id (T07)
        p = act(Action(rev=p["rev"], action="propose", sheet=sheet3), token=owner_tok, cf_session="")
        req_id = "accept-once-1"
        accept_rev = p["rev"]
        p = act(Action(rev=accept_rev, action="accept", actor="Judge", request_id=req_id), token=rev_tok, cf_session="")
        p_dup = act(Action(rev=accept_rev, action="accept", actor="Judge", request_id=req_id), token=rev_tok, cf_session="")
        assert p_dup["rev"] == p["rev"]
        assert len(p["versions"]) == 2
        assert "Pages (Launch) — 5 pages" in p["versions"][0]["lines"]
        assert "Pages (Launch) — 8 pages" in p["versions"][1]["lines"]
        page_item_id = next(r["id"] for r in p["items"] if r["field"] == "Pages" and r["phase"] == "Launch")
        v0_dec = next(d for d in p["versions"][0]["decisions"] if d["id"] == page_item_id)
        v1_dec = next(d for d in p["versions"][1]["decisions"] if d["id"] == page_item_id)
        assert v0_dec["answer"] == "5 pages"
        assert v1_dec["answer"] == "8 pages"

        # Singular addition updates 8 pages -> 9 pages
        sheet1 = Sheet(request="Add 1 additional page", kind="Addition", currency="INR", units=1, low=2, high=3, rate=1000, capacity=3)
        p = act(Action(rev=p["rev"], action="propose", sheet=sheet1), token=owner_tok, cf_session="")
        p = act(Action(rev=p["rev"], action="accept", actor="Judge"), token=rev_tok, cf_session="")
        assert "Pages (Launch) — 9 pages" in p["versions"][2]["lines"]
        assert read(token=owner_tok, cf_session="")["state"]["versions"][0]["lines"] == p["versions"][0]["lines"]

    _with_temp_db(scenario)


def test_t01_t15_pipeline_and_web_compat():
    # Blank input rejected
    try:
        web_analysis(WebIntake(raw_text="     "))
        raise AssertionError("Expected HTTP 422 on whitespace input")
    except HTTPException as exc:
        assert exc.status_code == 422
    # Offline deterministic fallback
    os.environ["CF_DISABLE_GROQ"] = "true"
    try:
        out = run_pipeline("We need an online store with five pages and Stripe.")
        assert out["analysis_mode"] == "rule_based_local"
        assert any(r["title"] == "Online store" and r["status"] == "confirmed" for r in out["requirements"])
    finally:
        os.environ.pop("CF_DISABLE_GROQ", None)
    # Scope-check returns Price pending note
    sc = web_scope.__globals__["WebScope"](confirmed_requirements=["Online store"], new_request="Add blog")
    res = web_scope(sc)
    assert "Price pending" in res["reasoning"]


if __name__ == "__main__":
    tests = [v for k, v in list(globals().items()) if k.startswith("test_") and callable(v)]
    for t in tests:
        t()
        print(f"PASS: {t.__name__}")
    print(f"All {len(tests)} audit regression checks passed.")
