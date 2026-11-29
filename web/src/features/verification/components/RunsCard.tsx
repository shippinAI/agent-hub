import { Card } from '../../../ui/Notice';
import { ago } from '../../../lib/time';
import type { Run } from '../verification.schema';
import { RunStatusBadge } from './RunStatusBadge';

export function RunsCard({ runs }: { runs: Run[] }) {
  return (
    <Card title="Agent runs">
      {runs.length === 0 ? <p className="muted">No agent has run on this task.</p> : (
        <ul className="verification-list">
          {[...runs].reverse().map((r) => (
            <li key={r.id} className="stack-0">
              <div className="row between gap-2">
                <a href={`#/run/${r.id}`}>Run {r.id}: {r.adapter}{r.model ? ` · ${r.model}` : ''}</a>
                <RunStatusBadge status={r.status} />
              </div>
              <span className="hint">{r.turns} turns · started {ago(r.started_at)}{r.reason ? ` · ${r.reason}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
