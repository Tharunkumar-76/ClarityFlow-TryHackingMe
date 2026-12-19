# ClarityFlow | Team Liminal | Round 3
Use Python 3.11+ with pip and venv. Start in the extracted ClarityFlow directory. Internet is needed for the first dependency install. No Docker or key required.

macOS: `sh Start-ClarityFlow.command`

Windows PowerShell:

    py -3 -m venv .venv
    .venv\Scripts\python -m pip install -r backend/requirements.txt
    .venv\Scripts\python start.py

Open http://127.0.0.1:8766/ and http://127.0.0.1:8765/ for Builder. Stop with Ctrl+C. If startup fails check both ports, rerun the install in the same environment and check /health on 8766 and /healthz on 8765. CF_SQLITE sets the local database path. Optional CF_OLLAMA_MODEL enables owner-requested two-quote suggestions on localhost:11434. Default rules work offline after setup.

## Judge journey
Try a sample project → Compare sources. Open each quote. Use the demo reviewer link, then save and approve each answer separately. Choose 5 pages, exclude login and give an exact launch date or Deferred. Resolve all remaining questions. Refresh the owner view and lock v1.0 under Scope. Enter “Add three additional product pages”, Addition, 3 units, 2 and 3 hours per unit, INR 1000/hour and 3 hours/day. Send, refresh the reviewer and approve. Refresh the owner to see v1.1 and download Printable HTML or JSON. Use browser Print to save PDF.

Use synthetic data. Anyone with a demo link can act in that role. Private reviews require two different registered usernames in separate browser profiles. Sign in via the review screen. Send the reviewer URL privately. Invitations expire after 24 hours. SQLite retains records. Export files contain source material. Review history stays separate from classic project data.

## Tests
Activate the venv. Install pytest and httpx with pip. Run python -m pytest -q tests from the root and again inside studio. With Node 24+ run node --test studio/tests/test_builder.mjs from root. For DOM tests install jsdom 31 locally with npm install --no-save jsdom@31 and run node tests/home.cjs and node tests/journey.cjs with the API running. In studio/frontend run npm ci, npm run build and npm run lint. Optional visual check requires pip install playwright and python -m playwright install chromium, then python tests/visual_review.py.

See TEST_RESULTS.md, docs/ROUND3.md and REMAINING_TASKS.md. This guide supersedes prior checkpoint instructions.

## 19 December workspace update
Start on http://127.0.0.1:8766/#login. Try a demo account loads FinPulse into this tab. Exit demo clears its tab-local project draft. Reviews stored on the server can outlive a tab. Continue to local workspace opens the previous device workspace. Registered users have browser-local drafts keyed by username, not a private cloud vault. Use separate browser profiles on shared machines. Avoid sensitive data. Sign-in establishes the server session for private scope reviews.

The suggested action changes based on sources, conflicts, questions, revenue and sign-off. Reanalyze older projects to apply updated extraction rules after backing them up. This can invalidate sign-off. Classic and Scope review decisions are distinct. Open AI & freelancer handoff in a project and review the editable Markdown. Review data is included when a project owner link is active in this tab. Export separately from Scope review if needed. Copy and paste or download and attach the file to an assistant. Share uses the system share sheet when supported. No background posting to external assistants.

Additional local checks from the project root with jsdom installed: node tests/register.cjs and node tests/access.cjs.
