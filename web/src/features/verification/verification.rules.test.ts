import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatUsd, gatePasses, gateRows, requiredEvidenceFor } from './verification.rules.ts';
import type { Evidence } from './verification.schema.ts';

const ev = (id: number, kind: string, status: string, fence: number): Evidence => ({
  id, task_id: 1, kind, status, summary: '', ref: '', sha256: null, data: null, author: 'claude-code', fence, created_at: '',
});

test('a required check counts only when its newest evidence under the current lease passed', () => {
  const rows = gateRows(['test.unit', 'ci.go', 'lint'], [
    ev(1, 'test.unit', 'fail', 2), ev(2, 'test.unit', 'pass', 2), ev(3, 'ci.go', 'pass', 1),
  ], 2);
  assert.deepEqual(rows.map((r) => [r.kind, r.status]), [['test.unit', 'pass'], ['ci.go', 'stale'], ['lint', 'missing']]);
  assert.equal(gatePasses(rows), false);
  assert.equal(gatePasses(gateRows(['test.unit'], [ev(9, 'test.unit', 'pass', 3)], 3)), true);
});

test('a newer failure under the current lease blocks the gate', () => {
  const rows = gateRows(['test.unit'], [ev(1, 'test.unit', 'pass', 2), ev(2, 'test.unit', 'fail', 2)], 2);
  assert.equal(rows[0].status, 'fail');
});

test('required checks come from the lane the task is in, else the lane of its latest run', () => {
  const lanes = [{ active: 'doing', requires_evidence: ['test.unit'] }, { active: 'reviewing' }];
  assert.deepEqual(requiredEvidenceFor(lanes, 'doing', undefined), ['test.unit']);
  assert.deepEqual(requiredEvidenceFor(lanes, 'review', 'doing'), ['test.unit']);
  assert.deepEqual(requiredEvidenceFor(lanes, 'review', undefined), []);
});

test('costs read as dollars at a useful precision', () => {
  assert.equal(formatUsd(0), '$0');
  assert.equal(formatUsd(54_724), '$0.05');
  assert.equal(formatUsd(1_200), '$0.0012');
});
