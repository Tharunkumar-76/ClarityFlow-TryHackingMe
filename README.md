# ClarityFlow — Team Liminal (Round 3 Finals)

Turn messy client requests into approved project scope: detect cross-document conflicts with verbatim evidence, collect explicit revision-aware client approvals, freeze scope versions (`v1.0+`), and calculate change cost and delivery impact.

## Prerequisites

- Python 3.11+ with `venv` and `pip`
- Node.js 20+ (optional, for JS/DOM checks and `studio/` Builder)

## Quick Start (Local)

### Windows PowerShell

```powershell
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.venv\Scripts\python.exe start.py
```

### macOS / Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python start.py
```

Open:
- **ClarityFlow Workspace & Scope Review:** `http://127.0.0.1:8766/`
- **Interactive Store Demo (no login required):** `http://127.0.0.1:8766/round3.html?stage=sample`
- **API Health:** `http://127.0.0.1:8766/health`
- **Optional Local Builder (`studio/`):** `http://127.0.0.1:8765/`

To run only the main backend without `studio/`:

```powershell
$env:CF_SQLITE="clarityflow.sqlite3"
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8766
```

## Environment Variables

| Variable | Purpose | Default |
|---|---|---|
| `CF_SQLITE` | Path to persistent SQLite database file | `clarityflow.sqlite3` |
| `CORS_ORIGINS` | Comma-separated allowed CORS origins | `http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:8766` |
| `CF_COOKIE_SAMESITE` | Session cookie `SameSite` policy (`lax`, `none`, `strict`) | `lax` |
| `CF_COOKIE_SECURE` | Set `true` in HTTPS production deployments | `false` |
| `GROQ_API_KEY` | Optional Groq API key for assisted clarification wording | Unset (rule-based fallback) |
| `GROQ_MODEL` | Optional Groq model name | `llama-3.1-8b-instant` |
| `CF_DISABLE_GROQ` | Set `true` to force offline deterministic mode | `false` |
| `CF_OLLAMA_MODEL` | Optional local Ollama model for `/round3/pair` quote check | Unset |

> API keys belong strictly on the backend and must never be committed or exposed in `frontend/`.

## Production Deployment (Vercel + Persistent FastAPI Backend)

1. **Backend (Render or persistent host):**
   - Deploy `backend/` with an attached persistent disk (e.g., `/var/data`).
   - Set `CF_SQLITE=/var/data/clarityflow.sqlite3`, `CF_COOKIE_SECURE=true`, `CF_COOKIE_SAMESITE=lax`, and `CORS_ORIGINS` to your Vercel domain.
   - Start command: `PYTHONPATH=..:. uvicorn app.main:app --host 0.0.0.0 --port $PORT` (run from `backend/` so both `app` and `ai.services.pipeline` resolve cleanly).
   - Verify `GET /health` returns `"release": "round3-finals"`.
2. **Frontend (Vercel):**
   - Update the destination host in `vercel.json` from `https://clarityflow-api.onrender.com` to your live backend URL.
   - Deploy the repository root to Vercel (`outputDirectory` is `frontend/`, zero npm build step required).
   - Vercel rewrites `/api/*`, `/round3*`, `/auth/*`, `/analyze`, and `/health` to the persistent FastAPI service.

## 5-Minute Judge Demo (Store Example)

1. Open the homepage and click **Try Interactive Demo →** (`/round3.html?stage=sample`).
2. Click **Compare sources →** to inspect the two conflicting messages:
   - **Source A:** `We need an online store with five pages, Stripe payments, a budget of INR 50,000 and no customer login.`
   - **Source B:** `The launch website should have eight pages and customer accounts. We want it to look modern and launch next month.`
3. Verify the two detected conflicts: **Pages** (`five pages` vs `eight pages`) and **Login** (`no customer login` vs `customer accounts`).
4. Open the **demo reviewer link** in a second tab. Save drafts and explicitly approve: `5 pages`, `Exclude login`, `Deferred` (or exact `YYYY-MM-DD`), and asset owner.
5. Refresh the **Owner** tab and click **Lock Scope v1.0**.
6. Submit a change request:
   - Request: `Add three additional product pages`
   - Type: `Addition`, Units: `3`, Min/Max hours: `2` / `3`, Rate: `1000`, Currency: `INR`, Capacity: `3` h/day
   - Expected estimate: **6–9 hours · INR 6,000.00–9,000.00 · 2–3 working days**
7. Approve the revision in the **Reviewer** tab. Refresh **Owner** to compare **v1.0** (`5 pages`) against **v1.1** (`8 pages`).
8. Export as **Printable HTML**, **Markdown**, **CSV**, or **JSON**.

## Key Safeguards & Audit Fixes

- **Exclusions preserved:** `"No Stripe"` and `"Do not add login"` are extracted as confirmed exclusions rather than integrations.
- **Invalid quantities rejected:** Zero/negative page counts are marked unclear; pricing rejects mismatched unit counts (including singular `"a page"`, written numbers `"three additional product pages"`, and ranges).
- **Phase & currency normalization:** Written phases (`phase two`, `post-launch`, `v2`) do not falsely contradict launch scope; equivalent currencies (`INR 50,000`, `₹50000.00`, `Rs. 50,000`, `₹50k`) normalize before comparison.
- **Authoritative versioning:** Accepting page additions/removals updates both `lines` and `decisions` on `v1.1` while keeping `v1.0` immutable. Workspace snapshots are clearly labelled **Draft Snapshots**.
- **Atomic workspace analysis:** Replacement analysis is validated and built in temporary state before replacing prior results; failed document extractions are marked `failed` with manual paste recovery.

## Running Tests

Install test dependencies if needed (`pytest`, `httpx`), then run:

```powershell
.venv\Scripts\python.exe -m pytest tests/backend -v
node --check frontend/round3.js
```

Note: `studio/` (Builder) is an optional standalone local tool and is not required for the primary Round 3 deployment.
