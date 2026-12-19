from fastapi import APIRouter
from app.schemas.request import AnalyzeRequest
from app.schemas.response import AnalyzeResponse
from app.services.analysis_service import analyze_request

try:
    from ai.services.pipeline import run_pipeline as _run_pipeline
except ImportError:
    _run_pipeline = None


def _analyze_validated(text: str) -> dict:
    if _run_pipeline is not None:
        return _run_pipeline(text, analyzer=analyze_request)
    return analyze_request(text)

router = APIRouter()

@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest):
    return _analyze_validated(payload.text)


# Compatibility for the public frontend's request/response shapes.
import re
from pydantic import BaseModel, Field


class WebIntake(BaseModel):
    raw_text: str = Field(min_length=5, max_length=100000)


class WebScope(BaseModel):
    confirmed_requirements: list[str] = Field(max_length=500)
    new_request: str = Field(min_length=1, max_length=4000)


@router.post("/api/v1/analyze")
def web_analysis(data: WebIntake):
    text = data.raw_text
    if not text.strip() or len(text.strip()) < 5:
        from fastapi import HTTPException
        raise HTTPException(422, "Enter at least 5 non-whitespace characters of client text.")
    result = _analyze_validated(text)
    requirements = []
    priority = {"P1": "high", "P2": "medium", "P3": "low"}
    for item in result["requirements"]:
        quote = item.get("verbatim_quote") or ""
        start = item.get("start_offset")
        if start is None or text[start:start+len(quote)] != quote:
            start = text.find(quote) if quote else -1
        confirmed = item["status"] == "confirmed"
        if confirmed and (not quote or start < 0):
            item["status"] = "unclear"
        row = dict(code=item["id"], title=item["title"],
                   description=item["title"]+" — "+item["description"],
                   status=item["status"], priority=priority.get(item["priority"],"medium"))
        if quote and start >= 0:
            row.update(evidence_quote=quote,
                       evidence_start=len(text[:start].encode("utf-16-le"))//2,
                       evidence_end=len(text[:start+len(quote)].encode("utf-16-le"))//2)
        requirements.append(row)
    conflicts = []
    for conflict in result["conflicts"]:
        quotes = [q["quote"] for q in conflict.get("quotes",[])]+["",""]
        conflicts.append(dict(title=conflict["title"],statement_a=quotes[0],
                              statement_b=quotes[1],reasoning=conflict["description"]))
    return dict(requirements=requirements, conflicts=conflicts,
                clarification_questions=[dict(question=q["question"],requirement_code=q["requirement_id"],
                    priority=priority.get(q["priority"],"medium")) for q in result["clarification_questions"]],
                missing_areas=[r["title"] for r in requirements if r["status"]=="missing"],
                analysis_mode=result.get("analysis_mode","rule_based_local"),
                ai_note=result.get("ai_note",""))


@router.post("/api/v1/scope-check")
def web_scope(data: WebScope):
    def words(s):
        return set(re.findall(r"\w{4,}",s.casefold()))
    asked = words(data.new_request)
    overlap = max((len(asked & words(r))/max(1,len(asked)) for r in data.confirmed_requirements),default=0)
    exact = any(data.new_request.strip().casefold()==r.strip().casefold() for r in data.confirmed_requirements)
    classification = "already_included" if exact else "potential_scope_change" if overlap or not data.confirmed_requirements else "out_of_scope"
    return dict(classification=classification, risk="medium",
                reasoning="Local wording comparison only. Price pending. Use Scope review for an approved estimate.")
