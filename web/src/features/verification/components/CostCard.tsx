import { Card, Kv } from '../../../ui/Notice';
import { formatTokens, formatUsd } from '../verification.rules';
import type { UsageTotals } from '../verification.schema';

export function CostCard({ usage }: { usage: UsageTotals }) {
  if (usage.events === 0) return <Card title="Cost"><p className="muted">No usage recorded for this task.</p></Card>;
  return (
    <Card title="Cost">
      <dl className="kvs">
        <Kv k="Spent">{formatUsd(usage.cost_micros)}{usage.unpriced_events > 0 && <span className="hint"> plus {usage.unpriced_events} unpriced</span>}</Kv>
        <Kv k="Input">{formatTokens(usage.input_tokens)} tokens</Kv>
        <Kv k="Cache read">{formatTokens(usage.cache_read_tokens)}</Kv>
        <Kv k="Cache write">{formatTokens(usage.cache_write_tokens)}</Kv>
        <Kv k="Output">{formatTokens(usage.output_tokens)} tokens</Kv>
      </dl>
      <p className="hint">Costs are list-price estimates the agent reported; on a subscription they count against plan usage.</p>
    </Card>
  );
}
