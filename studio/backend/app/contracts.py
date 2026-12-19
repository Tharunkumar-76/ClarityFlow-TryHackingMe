from typing import Literal

from pydantic import BaseModel, Field

Status = Literal["confirmed", "unclear", "missing"]


class ProviderSettings(BaseModel):
    provider: Literal["openai", "anthropic", "gemini", "ollama"] = "openai"
    model: str = Field(default="", max_length=160, pattern=r"^[a-zA-Z0-9._:/-]*$")
    key: str = Field(default="", max_length=4000, pattern=r"^[^\r\n]*$")
    base_url: str = Field(default="", max_length=120)


class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=25000)
    providerSettings: ProviderSettings | None = None


class Requirement(BaseModel):
    id: str
    title: str
    description: str
    status: Status
    verbatim_quote: str | None = None
    start_offset: int | None = None
    end_offset: int | None = None
    was_downgraded: bool = False
    downgrade_reason: str | None = None


class Quote(BaseModel):
    text: str
    start_offset: int | None = None
    end_offset: int | None = None


class Conflict(BaseModel):
    id: str
    title: str
    description: str
    requirement_ids: list[str]
    quotes: list[Quote]


class Brief(BaseModel):
    id: str
    label: str
    content: str
    is_tbc: bool = False


class Checklist(BaseModel):
    id: str
    requirement_id: str
    description: str
    completed: bool = False


class Question(BaseModel):
    id: str
    priority: Literal["P1", "P2", "P3"]
    requirement_id: str
    question: str
    context: str | None = None


class Analysis(BaseModel):
    readiness_score: int = Field(ge=0, le=100)
    readiness_status: Literal["Ready", "Needs Clarification", "Not Ready"]
    conflicts: list[Conflict]
    requirements: list[Requirement]
    brief: list[Brief]
    checklist: list[Checklist]
    clarification_questions: list[Question]


class BuildRequest(BaseModel):
    providerSettings: ProviderSettings | None = None
    prompt: str = Field(min_length=1, max_length=100000)
    files: dict[str, str] = Field(default_factory=dict, max_length=64)
    stage: Literal["blueprint", "build", "edit", "repair", "brief"] | None = None
    blueprint: dict[str, list[str]] | None = None
    error: dict[str, str] | None = None
    approvedBrief: str | None = Field(default=None, max_length=100000)
