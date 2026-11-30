import { useState } from 'react';
import { ago } from '../../../lib/time';
import { useData } from '../../../lib/useData';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { Card, Empty, Notice } from '../../../ui/Notice';
import { RunStatusBadge } from '../components/RunStatusBadge';
import { fetchChainReport, fetchRecentRuns, fetchScores, type ScoreGrouping } from '../verification.api';
import { formatPct, formatUsd } from '../verification.rules';
import '../verification.css';

const groupings: { id: ScoreGrouping; label: string }[] = [
  { id: 'adapter', label: 'Agent' }, { id: 'model', label: 'Model' }, { id: 'principal', label: 'Seat owner' }, { id: 'lane', label: 'Lane' },
];

function ChainCard() {
  const d = useData(fetchChainReport, []);
  if (d.error) return <Notice tone="error">{d.error.message}</Notice>;
  if (!d.data) return null;
  const c = d.data;
  return c.ok
    ? <Notice tone="success">Audit chain intact: all {c.count} events link up to head {c.head_hash.slice(0, 12)}.</Notice>
    : <Notice tone="error">Audit chain broken at event {c.broken_seq}: {c.reason}</Notice>;
}

function ScoresCard() {
  const [by, setBy] = useState<ScoreGrouping>('adapter');
  const d = useData(() => fetchScores(by), [by]);
  return (
    <Card title="How agents are doing" actions={groupings.map((g) => (
      <Button key={g.id} size="sm" variant={by === g.id ? 'primary' : 'ghost'} onPress={() => setBy(g.id)}>{g.label}</Button>))}>
      {d.error ? <Notice tone="error">{d.error.message}</Notice> : !d.data ? <p className="muted">Loading…</p> : d.data.length === 0
        ? <Empty title="No finished runs yet" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{groupings.find((g) => g.id === by)?.label}</th><th>Runs</th><th>Accepted</th><th>Reworked</th>
                <th>Not completed</th><th>Success</th><th>Cost</th><th>Per accepted</th></tr></thead>
              <tbody>
                {d.data.map((s) => (
                  <tr key={s.key}>
                    <td><code>{s.key || '—'}</code></td><td>{s.runs}</td><td>{s.accepted}</td><td>{s.reworked}</td>
                    <td>{s.handed_off + s.failed + s.lost}</td><td>{formatPct(s.success_pct)}</td><td>{formatUsd(s.cost_micros)}</td>
                    <td>{s.cost_per_accepted_micros === null ? '—' : formatUsd(s.cost_per_accepted_micros)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </Card>
  );
}

// RunsPage is the factory's report card: is the record intact, how each agent scores, and every recent run.
export function RunsPage() {
  const d = useData(() => fetchRecentRuns(100), []);
  return (
    <div className="page">
      <div className="page-head"><div className="stack-1"><h1 className="page-title">Runs</h1>
        <p className="muted">Every agent run, how it ended, and whether the record behind it checks out.</p></div></div>
      <div className="stack-4">
        <ChainCard />
        <ScoresCard />
        <Card title="Recent runs">
          {d.error ? <Notice tone="error">{d.error.message}</Notice> : !d.data ? <p className="muted">Loading…</p> : d.data.length === 0
            ? <Empty title="No runs yet">Start a seat with hub-seat and its runs show up here.</Empty> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Run</th><th>Task</th><th>Agent</th><th>Status</th><th>Turns</th><th>Started</th></tr></thead>
                  <tbody>
                    {d.data.map((r) => (
                      <tr key={r.id}>
                        <td><a href={`#/run/${r.id}`}>{r.id}</a></td>
                        <td><a href={`#/task/${r.task_id}`}>#{r.task_id} {r.task_title}</a> <Badge tone="outline">{r.project}</Badge></td>
                        <td>{r.adapter}{r.model ? <span className="hint"> · {r.model}</span> : null}</td>
                        <td><RunStatusBadge status={r.status} /></td><td>{r.turns}</td><td>{ago(r.started_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </Card>
      </div>
    </div>
  );
}
