from typing import Literal, Optional
from pydantic import BaseModel

class Requirement(BaseModel):
    id: str
    title: str
    description: str
    status: Literal["confirmed", "unclear", "missing"]
    verbatim_quote: Optional[str] = None
    start_offset: Optional[int] = None
    end_offset: Optional[int] = None
    source_index: Optional[int] = None
    priority: str = "P2"
    reason: str = ""

class AnalyzeResponse(BaseModel):
    readiness_score: int
    readiness_status: Literal["Ready", "Needs Clarification", "Not Ready"]
    requirements: list[Requirement]
    conflicts: list[dict]
    readiness: dict = {}
    security_flags: list[dict] = []
    analysis_mode: str = "rule_based_local"
    brief: list[dict]
    checklist: list[dict]
    clarification_questions: list[dict]
