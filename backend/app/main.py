import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import router
from app.api.lifecycle import router as lifecycle_router
from app.core.config import settings

app = FastAPI(title=settings.app_name, version="0.3.0")
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.include_router(router)
app.include_router(lifecycle_router)
from app.api.round3 import router as round3_router
app.include_router(round3_router)

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "clarityflow-api",
        "release": "round3-finals",
        "groq_configured": bool(os.getenv("GROQ_API_KEY")),
    }

from pathlib import Path
from fastapi.staticfiles import StaticFiles
_frontend_dir = Path(__file__).resolve().parents[2] / "frontend"
if _frontend_dir.is_dir():
    app.mount("/", StaticFiles(directory=_frontend_dir, html=True), name="website")
