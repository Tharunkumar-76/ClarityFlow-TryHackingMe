# Active checkpoint ClarityFlow-Guided-Workspace.zip

Read START-HERE.md. Current batches: UI and interactive homepage, Evidence and documents, Approval controls, Change worksheet, QA, handoff and workspace reader with summary filters, direct tools, login, isolated demo and AI handoff. See REMAINING_TASKS.md for follow-up work. Earlier notes follow.

# Public UI integration
The default entry now uses the public clarityflow-fork.vercel.app frontend with local dependency files, dashboard and project review panels. Open the root URL. GET /legacy.html retains the previous checkpoint front door. POST /api/v1/analyze and /api/v1/scope-check are local compatibility adapters. No cloud credentials or database included.

# Round 3 | 17 December 2026
Built from the supplied Checkpoint-02A copy. Start with START-HERE.md. The following older handoff is historical.
backend/app/api/round3.py adds transactional, token-scoped reviews. frontend/round3.html, round3.js and review-tokens.css implement the local owner and reviewer journey. Run tests/backend/test_round3.py and tests/journey.cjs. Read TEST_RESULTS.md before making claims. Next verify browser layout and actual download in desktop and mobile browsers. Keep the existing deployment untouched.

# CLARITYFLOW AI HANDOFF
## Project identity
ClarityFlow, FastAPI + vanilla JS lifecycle (port 8766) + Studio (port 8765, React/Vite compiled). Repo: SVMoniss/ClarityFlow-TryHackingMe (clarityflow-builder).
## Current version
Checkpoint-02A-Extraction-Fixed (2026-12-12), base Checkpoint-01-Requirements.
## Entry points
Lifecycle site + API: `cd backend && uvicorn app.main:app --port 8766` (serves frontend/: index.html, workspace.html, review.html). Studio: `cd studio && python3 backend/app/main.py` (8765). Both: `python3 start.py` or `sh Start-ClarityFlow.command`.
## Completed this batch
- backend/app/services/analysis_service.py: clause-level atomic extractor. Tentative words only affect their own clause. Typed extractors: online store, artifacts, integrations (Stripe etc.), page counts/ranges, relative/exact timelines, budget, asset ownership, auth/roles. Domain-aware missing items. Cross-message page conflicts. Injection sentences flagged, never extracted. Readiness = 100 minus 12/P1, 6/P2, 3/P3, 15/conflict; deductions returned.
- frontend/app.js: `sharedAnalysis()` calls POST /analyze; falls back to old browser extractor only if the server is unreachable (labelled `current.mode`). `runAnalysis` is async.
- frontend/v0.js: evidence labels fixed (missing => "No supporting evidence found. Client confirmation required.").
- tests/backend/test_analysis.py: store regression + atomic clause tests (no hardcoded full output).
## Files modified
backend/app/services/analysis_service.py, backend/app/schemas/response.py, backend/app/api/lifecycle.py, frontend/app.js, frontend/v0.js, frontend/workspace.js, tests/backend/*, studio/frontend/dist (rebuilt).
## Test commands
`python3 -m pytest tests` (root) | `cd studio && python3 -m pytest tests` | `cd studio/frontend && npm ci && npm run build && npm run lint`
## Known problems
Homepage still shows dashboard/problem/toolkit sections; two separate frontends with no shared nav; page-count quote may include trailing period; AI extraction untested live; project data stored as JSON blob.
## Exact next task
Phase 4: make homepage prompt-first (hide dashboard/ops/problem sections behind their own routes), then Phase 2 tokens. Package a checkpoint before any large refactor.
## Instructions for the next assistant
Read this file and PROJECT_STATE.json, run all three test commands, do not rebuild, return a cumulative ZIP.
