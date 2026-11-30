# agent-hub as a software factory: rewrite plan

Started 2026-11-26. Baseline: the Nov 24 review (board and audit trail strong; no agent runtime, no
verification gate, no git provenance, no cost ledger, CI never ran on master). This file is the plan of
record; each increment lands as its own reviewable change and ticks its line here.

## Target architecture

Keep what is already right and build the missing factory pillars around it.

| Layer | Status | What it is |
|---|---|---|
| Board | keep | Leases, fencing, SKIP LOCKED claim-next, WIP, deps, idempotency (`server/internal/store`). |
| Audit | keep | Append-only hash-chained `events`, verify endpoint, action feed. |
| Sandbox + bridge | keep, prove in CI | bubblewrap / Seatbelt confinement, egress proxy, grants (`bridge/`). |
| Evidence gate | new | Tasks carry acceptance criteria; a lane can require evidence kinds (CI check, test run, eval, review) before `complete` moves the task. Requirements are workflow data; the refusal is a code rule. |
| Git provenance | new | Task to branch, commits, PR and check runs. Check-run results become evidence automatically. |
| Usage ledger | new | `usage_events` (tokens by kind, `billing_kind`, `cost_basis`), price catalog, `subscriptions.spend` written, budgets trip routing (docs/devagotchi/30, 33). |
| Seat runtime | new | A dispatcher claims ready tasks for configured seats and runs a headless agent (Claude Code `-p --output-format stream-json`, Codex exec) inside the bridge sandbox on a git worktree; streams the transcript, records usage, attaches evidence, opens the PR, heartbeats the lease. |
| Run records | new | Per-claim transcript and run metadata (`runs`), OpenTelemetry spans. |
| Outcome loop | new | Score each run from review verdict and CI result; feed scores into seat routing. |
| Conformance suite | new | The hubtest protocol tests driven over HTTP/MCP only, so the Rust build in the Devagotchi fork is measured against the same suite. |

## Increments, in order

1. **CI that gates.** Done. `ci` and `codeql` trigger on `master`; the runner allows unprivileged user
   namespaces so bwrap works; sandbox tests skip honestly on machines without a sandbox and fail in CI
   (`DEVAGOTCHI_REQUIRE_SANDBOX=1`). Fixes the gofmt drift and two order-dependent tests.
2. **Acceptance criteria and evidence.** Done. `tasks.acceptance` field, `task_evidence` table
   (append-only, each row logged as `evidence.added` in the hash chain), lane `requires_evidence` in
   workflow data, `complete` refuses with `evidence_missing`. Evidence counts only under the current
   fence, and the newest row per kind decides. REST (`POST /tasks/{id}/evidence`), MCP (`add_evidence`)
   and CLI (`hub evidence`, `hub new --accept`). The default preset requires nothing yet; turning on
   `requires_evidence: ["ci_check"]` for the build lane waits for increment 3, when CI attaches it.
3. **Git provenance.** Done. `task_links` (branch, commit, PR, check run; `link_git` over REST, MCP and
   `hub link`); signed GitHub webhook ingest at `/api/v1/integrations/github` (push, pull_request,
   check_run; deduplicated by delivery id). Each finished check attaches evidence `ci.<check name>` for
   the branch's head commit, so a lane can require e.g. `["ci.go", "ci.web"]`, and a push makes older
   results stale. Evidence only flows through links a hub principal made; a branch that merely names a
   task (`hub-12`) is linked for provenance but cannot satisfy its gate. Lane requirements stay
   per-project data, since check names differ per repo; the default preset still requires none.
4. **Usage ledger and budgets.** Done. `usage_events` (append-only, one row per model call or turn,
   with input, cache read, cache write, output and reasoning tokens, provider, model, billing kind,
   task and lease). Cost is micro-USD: as the provider charged it, computed from `price_catalog`, or
   the client's estimate, and the basis is stored. Retries are deduplicated by `external_ref` or
   `dedupe_key`. `budgets` (scope all, principal, project or task; cost or tokens; per day, week, month
   or total; humans only) stop new claims with `budget_exceeded` and log `budget.exceeded` once per
   period. REST (`POST/GET /usage`, `/budgets`, `/prices`), MCP (`record_usage`, `usage_summary`), CLI
   (`hub usage`, `hub budgets`), and task detail shows its spend. Not yet: the price catalog ships
   empty (prices are dated data with a source, not code), no monthly partitions or rollups, and
   `subscriptions.spend` is not written.
5. **Seat runtime v1.** Done. `hub-seat` (`server/cmd/hub-seat`, `internal/seat`): claim_next, a git worktree
   per task on branch `hub/<id>-<slug>`, headless Claude Code (`-p --output-format stream-json`) confined by
   bubblewrap to the worktree with egress only to allowed hosts, heartbeats with progress, transcript to a
   local JSONL file, usage per model from the stream, commit by the seat, branch and commit links, local
   checks as evidence for the head commit, push and draft PR, then complete (waiting for CI evidence up to
   `--ci-wait`) or hand off to a human. Tested end to end with a scripted agent, both unsandboxed and inside
   bwrap. Found and fixed on the way: the sandbox's egress forwarder died when `sandbox-init` exec'd the
   command, so allowlisted network never worked inside bwrap (bridge and seat now share `sandbox.Init`,
   with a regression test). Not yet: no real model run in CI (no API key there), budgets are checked at claim time, not mid-run.
   `scripts/real-run.sh` does one real Claude Code run on a throwaway hub and repo (no push, no PR); `AGENT=fake` runs the same

First real run (Nov 28, cloud box, as root): Claude Code (claude-sonnet-5-5) took the "Add Reverse to strutil" ticket to review in 7 turns for $0.055, with test.unit evidence passing and the event chain intact. It first failed because Claude Code refuses --dangerously-skip-permissions as root; the claude-code default is now a tool allowlist (acceptEdits plus Read, Edit, Write, Glob, Grep and the go toolchain). Open point: a check the agent already ran can come back cached, so a check command should defeat its tool's cache (the script uses go test -count=1).
   wiring with a scripted agent.
6. **Second adapter.** Done. `hub-seat --adapter codex` runs `codex exec --json` under the same contract
   (sandbox, worktree, commit, checks, usage, run record). The event format was read from Codex's source
   (`codex-rs/exec/src/exec_events.rs`); usage is summed from `turn.completed` (cached input is part of input,
   reasoning part of output) and recorded under `--model`, since the stream names no model. A failed turn or
   stream error hands the task off. Tested with a scripted Codex; no real Codex run yet (no key here).
7. **Run records and traces.** Done (transcript storage). Each seat run is a `runs` row opened under the
   lease; the seat streams the agent's JSONL to the hub in ordered, retry-safe chunks while it works, and
   finishing hashes the transcript into the event chain (`run.finished`). Finished runs and chunks are
   frozen in the database. A new run on the task marks a still-open older one lost. Task detail and
   `get_task` list runs; `GET /runs/{id}` pages the transcript. Not yet: a transcript viewer in the UI,
   OTel export.
8. **Outcome loop.** Done (first cut). Each run records its lane. A completed run is *accepted* when a later
   lane (review) finishes the task, *reworked* when the same lane has to run again, *pending* until one of
   those happens; runs that did not complete count against. `GET /scores` and `run_scores` give success rate
   and cost per accepted run by principal, adapter, model, lane or project. Routing is opt-in: with
   `route_min_runs` above 0, `claim_next` skips lanes where the caller's success rate is under
   `route_min_success_pct` (assigned work is never skipped) and says which tasks it routed away. Not yet:
   scores by label, decay of old runs, cost-aware routing, a scores page in the UI.
9. **Conformance suite.** Done (first cut). `server/conformance` checks the protocol over REST and MCP only, in
   isolated projects; the Go server runs it in hubtest, and any other build runs it with a URL and three tokens
   (`docs/conformance.md`). Twelve cases cover errors, leases, fencing, claim_next, idempotency, versions, the
   review lane, evidence, runs, usage, the event chain and MCP. Not yet: lease expiry, SSE, the webhook, budgets
   and routing, the evidence gate on a lane, admin surfaces.

## Open decisions (parked, the owner decides)

- **Go and Rust (settled).** agent-hub is Go. The Rust version is the Devagotchi fork. Every contract (REST, MCP,
  DB schema) stays language-neutral so the conformance suite measures both.
- **Own org.** Moving agent-hub to its own GitHub org needs the owner's yes; nothing here assumes it.
- **One board or two.** Devagotchi's hub also has a board. Whether agent-hub stays a separate module or
  becomes the board Devagotchi embeds is open.
- **Freeze banner.** README still says the repo is frozen and superseded by Devagotchi. It stays until
  the owner says to lift it.
- **Gate on by default?** The default build lane requires no evidence. Turning it on for agent-hub's own
  project (`requires_evidence: ["ci.go", "ci.web", "ci.lint"]`) is a one-line workflow edit once the
  webhook is installed on the repo, which needs the owner's yes (it is a repo setting).
- **Release and images.** `release.yml` and `images.yml` still trigger on `main`, so merging to
  `master` does not start release PRs or GHCR pushes. Flip them when a real release is wanted.

## Verification UI (Nov 29)

The hub's UI now shows the proof behind each task: on the task page, the lane's required checks against the evidence
under the current lease (gate passes or blocks close), acceptance criteria, agent runs, cost and git links. `#/run/{id}`
shows a run's transcript as readable steps and re-hashes it in the browser against the run record. `#/runs` lists
recent runs, agent scores by agent, model, seat owner or lane, and whether the audit chain is intact. It is the first
feature built to the web folder law in `docs/web/patterns.md` (feature folders, arktype schemas at the API boundary,
`npm run check` in CI). The older pages move to that layout one feature at a time.

