import type { Evidence } from './verification.schema';

// Pure rules the cards render: no fetching and no React, so the checks in verification.rules.test.ts pin them.

export type GateStatus = 'pass' | 'fail' | 'missing' | 'stale';
export type GateRow = { kind: string; status: GateStatus; evidence?: Evidence };

// gateRows mirrors the server's evidence gate: a required kind counts only when its newest evidence under the
// task's current fence passed. Evidence from an earlier lease shows as stale.
export function gateRows(required: string[], evidence: Evidence[], fence: number): GateRow[] {
  return required.map((kind) => {
    const all = evidence.filter((e) => e.kind === kind).sort((a, b) => b.id - a.id);
    const current = all.find((e) => e.fence === fence);
    if (current) return { kind, status: current.status === 'pass' ? 'pass' : 'fail', evidence: current };
    return all[0] ? { kind, status: 'stale', evidence: all[0] } : { kind, status: 'missing' };
  });
}

export const gatePasses = (rows: GateRow[]): boolean => rows.every((r) => r.status === 'pass');

export function formatUsd(micros: number): string {
  if (micros === 0) return '$0';
  return micros < 10_000 ? `$${(micros / 1e6).toFixed(4)}` : `$${(micros / 1e6).toFixed(2)}`;
}

export function formatTokens(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  return n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n);
}

export const shortSha = (sha: string): string => sha.slice(0, 12);

export const formatPct = (pct: number | null): string => (pct === null ? 'not scored yet' : `${Math.round(pct)}%`);

// requiredEvidenceFor names the evidence kinds the task's lane requires: the lane whose active state the task is
// in, else the lane of its latest run (a task in review was completed out of that lane).
export function requiredEvidenceFor(
  lanes: { active: string; requires_evidence?: string[] }[], state: string, latestRunLane: string | undefined,
): string[] {
  const lane = lanes.find((l) => l.active === state) ?? lanes.find((l) => l.active === latestRunLane);
  return lane?.requires_evidence ?? [];
}
