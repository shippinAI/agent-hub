# verification

Shows whether an agent's work can be trusted: the evidence gate, the runs that did the work, what they cost, the
code they touched, the transcript (hashed in the browser against the hub's record) and the audit chain.

| File | Role |
| --- | --- |
| `index.ts` | Public surface: `VerificationPanel`, `RunDetailPage`, `RunsPage`. Import from here only. |
| `verification.schema.ts` | arktype schemas for every response this feature reads, and the types inferred from them. |
| `verification.api.ts` | The only module that calls the hub. Every response goes through its schema. |
| `verification.rules.ts` | Pure rules: the gate mirror, required checks for a lane, formatting. |
| `verification.rules.test.ts` | `node --test` checks for the rules. |
| `transcript.parse.ts` | Claude Code stream-json and Codex exec events to readable entries (arktype per line shape). |
| `transcript.hash.ts` | Reads a whole transcript and checks its sha256 against the run record. |
| `verification.css` | Styles for this feature only, on the app's tokens. |
| `components/` | `VerificationPanel` (task page column), `GateCard`, `RunsCard`, `CostCard`, `GitLinksCard`, `RunStatusBadge`. |
| `pages/` | `RunsPage` (`#/runs`), `RunDetailPage` (`#/run/{id}`). |

Endpoints read: `GET /tasks/{id}`, `GET /runs`, `GET /runs/{id}`, `GET /scores`, `GET /events/verify`.
