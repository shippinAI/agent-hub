import { Badge } from '../../../ui/Badge';
import { Card } from '../../../ui/Notice';
import { shortSha } from '../verification.rules';
import type { GitLink } from '../verification.schema';

export function GitLinksCard({ links }: { links: GitLink[] }) {
  if (links.length === 0) return null;
  return (
    <Card title="Code">
      <ul className="verification-list">
        {links.map((l) => (
          <li key={l.id} className="stack-0">
            <div className="row between gap-2">
              <span><Badge tone="outline">{l.kind}</Badge>{' '}
                {l.url ? <a href={l.url} target="_blank" rel="noreferrer noopener">{l.ref || l.url}</a> : <code>{l.ref}</code>}</span>
              {l.state && <Badge tone="neutral">{l.state}</Badge>}
            </div>
            <span className="hint">{l.repo}{l.head_sha ? ` · head ${shortSha(l.head_sha)}` : ''}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
