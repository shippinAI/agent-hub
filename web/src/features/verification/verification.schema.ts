import { type } from 'arktype';

// Wire shapes for the verification feature, checked at the API boundary (see verification.api.ts).
// They mirror the Go structs in server/internal/store: evidence.go, links.go, usage.go, runs.go, scores.go, verify.go.

const isoTime = type('string');

export const evidenceSchema = type({
  id: 'number', task_id: 'number', kind: 'string', status: "'pass' | 'fail' | 'warn' | 'pending' | string",
  summary: 'string', ref: 'string', sha256: 'string | null', data: 'unknown', author: 'string', fence: 'number',
  created_at: isoTime,
});

export const gitLinkSchema = type({
  id: 'number', task_id: 'number', kind: 'string', repo: 'string', ref: 'string', url: 'string', state: 'string',
  head_sha: 'string', data: 'unknown', author: 'string', created_at: isoTime, updated_at: isoTime,
});

export const usageTotalsSchema = type({
  key: 'string', events: 'number', input_tokens: 'number', cache_read_tokens: 'number', cache_write_tokens: 'number',
  output_tokens: 'number', cost_micros: 'number', unpriced_events: 'number', estimate_micros: 'number',
});

export const runSchema = type({
  id: 'number', task_id: 'number', fence: 'number', principal_id: 'string', seat: 'string', adapter: 'string',
  lane: 'string', model: 'string', session_id: 'string', branch: 'string', head_sha: 'string',
  status: "'running' | 'completed' | 'handed_off' | 'lost' | 'failed'", reason: 'string', turns: 'number',
  transcript_bytes: 'number', transcript_chunks: 'number', transcript_sha256: 'string', truncated: 'boolean',
  started_at: isoTime, ended_at: 'string | null',
});

export const runListItemSchema = runSchema.and({ task_title: 'string', project: 'string' });

export const scoreSchema = type({
  key: 'string', runs: 'number', accepted: 'number', reworked: 'number', pending: 'number', handed_off: 'number',
  failed: 'number', lost: 'number', scored: 'number', success_pct: 'number | null', cost_micros: 'number',
  cost_per_accepted_micros: 'number | null', turns: 'number',
});

export const chainReportSchema = type({
  ok: 'boolean', count: 'number', head_seq: 'number', head_hash: 'string', 'broken_seq?': 'number', 'reason?': 'string',
});

// The verification part of GET /tasks/{id}; the rest of that payload belongs to the board pages.
export const taskVerificationSchema = type({
  task: { id: 'number', state: 'string', fence: 'number', acceptance: 'string[] | null', '+': 'ignore' },
  evidence: evidenceSchema.array(), links: gitLinkSchema.array(), usage: usageTotalsSchema, runs: runSchema.array(),
  '+': 'ignore',
});

export const runsPageSchema = type({ runs: runListItemSchema.array() });
export const scoresPageSchema = type({ scores: scoreSchema.array(), group_by: 'string' });
export const transcriptPageSchema = type({ run: runSchema, chunks: type({ seq: 'number', body: 'string' }).array(), more: 'boolean' });

export type Evidence = typeof evidenceSchema.infer;
export type GitLink = typeof gitLinkSchema.infer;
export type UsageTotals = typeof usageTotalsSchema.infer;
export type Run = typeof runSchema.infer;
export type RunListItem = typeof runListItemSchema.infer;
export type Score = typeof scoreSchema.infer;
export type ChainReport = typeof chainReportSchema.infer;
export type TaskVerification = typeof taskVerificationSchema.infer;
export type TranscriptPage = typeof transcriptPageSchema.infer;
