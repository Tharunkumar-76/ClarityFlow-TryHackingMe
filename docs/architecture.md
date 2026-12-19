# ClarityFlow architecture

- `frontend/`: responsive browser experience and workspace UI.
- `backend/`: FastAPI application, request/response schemas, API routes, and orchestration service.
- `ai/`: prompts, model adapters, and AI pipeline.
- `tests/`: backend, AI, and integration test suites.

The frontend currently runs as a zero-build HTML/CSS/JavaScript prototype for easy review. The React/Vite migration can happen component-by-component without changing the API contract. The API's current analysis service is rule-based scaffolding, not production AI.
