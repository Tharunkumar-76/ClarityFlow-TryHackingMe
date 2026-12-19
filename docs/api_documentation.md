# API

## `GET /health`
Returns service health.

## `POST /analyze`
Request: `{ "text": "client request text (20–30000 chars)" }`

Returns readiness score/status, requirements, conflicts, brief, checklist, and clarification questions. The current implementation is a starter rule-based analyzer.
