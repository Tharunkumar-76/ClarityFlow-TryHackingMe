# Feature comparison

## 01   Compare individual claims

A page count can be hidden inside a long request. The review shows the two source passages side by side and opens each quote in its original message. It distinguishes missing information from a contradiction.

In the sample, five and eight pages conflict. The request for customer accounts also conflicts with the earlier exclusion of customer login. Confirm the release phase before resolving either item.

## 02   Approve the exact answer

The decision inbox puts conflicts and affected tasks first. Saving an answer creates a draft. A separate reviewer action approves its wording. Revisions reopen approval and stale writes are rejected.

The demo uses link-based roles. Private projects require distinct registered accounts. The project owner can revoke the invitation. Review history records actor, time and revision.

## 03   Price only the change

A locked v1.0 keeps the original five pages. The owner proposes three more and enters a rate and capacity. The reviewer can reject the proposal or approve v1.1 with eight pages.

3 pages x 2 to 3 hours = 6 to 9 hours. At INR 1,000 per hour, the added work costs INR 6,000 to 9,000. At three productive hours per day it requires two to three working days.

## Architecture

The original browser workspace opens a JavaScript review screen. FastAPI validates payloads with Pydantic and stores review documents, revisions and frozen versions in SQLite. Decimal arithmetic calculates costs. The optional local model can only suggest a relation between two quotes. The React and Vite Builder runs separately on port 8765.

## Roadmap and limitations

The parser handles selected English phrases. A missing phase is labeled as assumed launch. Check ambiguous matches manually. Change hints are keyword based. Submit one change at a time. Only additive page counts have automatic baseline arithmetic. Other changes are recorded as amendment lines. Dependencies are notes. The estimate assumes sequential work and excludes tax and contingency.

Next, verify the full browser journey on desktop and mobile, add genuine screenshots, test file imports and a running local model, improve mixed-request classification and validate private review access before public use. Review storage retention and deploy only on a persistent host. No public release was made.

## Submission checklist

Verify public app, public repository and viewer PDF in a private window. Include features, architecture, three improvements, testing and roadmap. Only the team leader submits once.