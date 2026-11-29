import { Badge } from '../../../ui/Badge';
import type { Run } from '../verification.schema';

const tone = { running: 'blue', completed: 'green', handed_off: 'amber', lost: 'red', failed: 'red' } as const;
const label = { running: 'Running', completed: 'Completed', handed_off: 'Handed off', lost: 'Lost', failed: 'Failed' } as const;

export function RunStatusBadge({ status }: { status: Run['status'] }) {
  return <Badge tone={tone[status]}>{label[status]}</Badge>;
}
