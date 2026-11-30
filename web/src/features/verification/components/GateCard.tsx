import { Badge } from '../../../ui/Badge';
import { Card } from '../../../ui/Notice';
import { gatePasses, type GateRow, type GateStatus } from '../verification.rules';
import type { Evidence } from '../verification.schema';

const statusTone = { pass: 'green', fail: 'red', missing: 'outline', stale: 'amber' } as const;
const statusLabel: Record<GateStatus, string> = { pass: 'Passed', fail: 'Failed', missing: 'Not run', stale: 'From an earlier lease' };
const evidenceTone = (s: string) => (s === 'pass' ? 'green' : s === 'fail' ? 'red' : 'amber');

// GateCard answers "may this task close?": the lane's required checks first, then every check attached.
export function GateCard({ acceptance, rows, evidence }: { acceptance: string[]; rows: GateRow[]; evidence: Evidence[] }) {
  const verdict = rows.length === 0 ? null : gatePasses(rows);
  return (
    <Card title="Verification" className={verdict === false ? 'card-warn' : ''}
      actions={verdict === null ? <Badge tone="outline">No required checks</Badge>
        : <Badge tone={verdict ? 'green' : 'red'}>{verdict ? 'Gate passes' : 'Gate blocks close'}</Badge>}>
      <div className="stack-3">
        {acceptance.length > 0 && (
          <div className="stack-1">
            <h3 className="section-label">Acceptance criteria</h3>
            <ul className="verification-list">{acceptance.map((a) => <li key={a}>{a}</li>)}</ul>
          </div>
        )}
        {rows.length > 0 && (
          <div className="stack-1">
            <h3 className="section-label">Required checks</h3>
            <ul className="verification-list">
              {rows.map((r) => (
                <li key={r.kind} className="row between gap-2">
                  <code>{r.kind}</code><Badge tone={statusTone[r.status]}>{statusLabel[r.status]}</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="stack-1">
          <h3 className="section-label">Evidence</h3>
          {evidence.length === 0 ? <p className="muted">Nothing attached yet.</p> : (
            <ul className="verification-list">
              {[...evidence].reverse().map((e) => (
                <li key={e.id} className="stack-0">
                  <div className="row between gap-2"><code>{e.kind}</code><Badge tone={evidenceTone(e.status)}>{e.status}</Badge></div>
                  {e.summary && <span className="hint prewrap">{e.summary}</span>}
                  <span className="hint">by {e.author}, lease {e.fence}{e.ref ? ` · ${e.ref}` : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
