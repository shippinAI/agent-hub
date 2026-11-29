import { useState } from 'react';
import { clock } from '../../../lib/time';
import { useData } from '../../../lib/useData';
import { Badge } from '../../../ui/Badge';
import { Button, LinkButton } from '../../../ui/Button';
import { Card, Kv, Notice } from '../../../ui/Notice';
import { RunStatusBadge } from '../components/RunStatusBadge';
import { fetchTranscriptPage } from '../verification.api';
import { formatTokens, shortSha } from '../verification.rules';
import { loadAndCheckTranscript, type TranscriptCheck } from '../transcript.hash';
import { parseTranscript } from '../transcript.parse';
import '../verification.css';

function HashLine({ check }: { check: TranscriptCheck }) {
  if (check.state === 'match') return <Notice tone="success">Transcript hash checked in your browser and matches the hub's record.</Notice>;
  if (check.state === 'mismatch') {
    return <Notice tone="error">Transcript hash does not match. Hub says {shortSha(check.expected)}, the stored text hashes to {shortSha(check.sha256)}.</Notice>;
  }
  return <Notice tone="info">{check.reason}</Notice>;
}

// RunDetailPage shows one agent run: what it was, whether its stored transcript is intact, and what it did.
export function RunDetailPage({ runId }: { runId: number }) {
  const [raw, setRaw] = useState(false);
  const d = useData(async () => {
    const { run } = await fetchTranscriptPage(runId, Number.MAX_SAFE_INTEGER);
    return { run, check: await loadAndCheckTranscript(run) };
  }, [runId], false);
  if (d.error) return <div className="page"><Notice tone="error">{d.error.message}</Notice></div>;
  if (!d.data) return <div className="page-loading" role="status">Loading run…</div>;
  const { run, check } = d.data;
  const text = check.chunks.map((c) => c.body).join('');
  const entries = parseTranscript(text);
  return (
    <div className="page">
      <LinkButton href={`#/task/${run.task_id}`} size="sm" className="back">← Task #{run.task_id}</LinkButton>
      <div className="page-head">
        <div className="stack-1">
          <div className="row wrap gap-2"><span className="task-id">Run {run.id}</span><RunStatusBadge status={run.status} />
            {run.truncated && <Badge tone="amber">Truncated</Badge>}</div>
          <h1 className="page-title">{run.adapter}{run.model ? ` · ${run.model}` : ''}</h1>
          <p className="muted">by {run.principal_id}{run.seat ? ` on seat ${run.seat}` : ''} · started {clock(run.started_at)}</p>
        </div>
      </div>
      <div className="detail-grid">
        <div className="stack-4">
          <HashLine check={check} />
          <Card title="What the agent did" actions={<Button size="sm" variant="ghost" onPress={() => setRaw(!raw)}>{raw ? 'Readable view' : 'Raw lines'}</Button>}>
            {text === '' ? <p className="muted">No transcript was stored.</p> : raw ? <pre className="code-block">{text}</pre> : (
              <ol className="transcript">
                {entries.map((e, i) => (
                  <li key={i}>
                    <details className="transcript-entry" data-kind={e.kind} open={e.kind === 'message' || e.kind === 'result'}>
                      <summary>{e.title}</summary>{e.body && <pre>{e.body}</pre>}
                    </details>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
        <div className="stack-4 detail-side">
          <Card title="Record">
            <dl className="kvs">
              <Kv k="Turns">{run.turns}</Kv>
              <Kv k="Lane">{run.lane || '—'}</Kv>
              <Kv k="Lease">{run.fence}</Kv>
              {run.branch && <Kv k="Branch"><code>{run.branch}</code></Kv>}
              {run.head_sha && <Kv k="Head"><code>{shortSha(run.head_sha)}</code></Kv>}
              {run.session_id && <Kv k="Session"><code>{run.session_id}</code></Kv>}
              <Kv k="Transcript">{formatTokens(run.transcript_bytes)} bytes in {run.transcript_chunks} chunks</Kv>
              {run.ended_at && <Kv k="Ended">{clock(run.ended_at)}</Kv>}
              {run.reason && <Kv k="Reason"><span className="prewrap">{run.reason}</span></Kv>}
            </dl>
            {run.transcript_sha256 && <p className="hint">sha256 <span className="hash">{run.transcript_sha256}</span></p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
