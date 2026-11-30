import { useData } from '../../../lib/useData';
import { Notice } from '../../../ui/Notice';
import { fetchTaskVerification } from '../verification.api';
import { gateRows, requiredEvidenceFor } from '../verification.rules';
import { CostCard } from './CostCard';
import { GateCard } from './GateCard';
import { GitLinksCard } from './GitLinksCard';
import { RunsCard } from './RunsCard';
import '../verification.css';

type LaneLike = { active: string; requires_evidence?: string[] };

// VerificationPanel is the task page's proof column: is the gate met, what did it cost, which runs did the work.
export function VerificationPanel({ taskId, lanes }: { taskId: number; lanes: LaneLike[] }) {
  const d = useData(() => fetchTaskVerification(taskId), [taskId]);
  if (d.error) return <Notice tone="error">{d.error.message}</Notice>;
  if (!d.data) return <div className="page-loading" role="status">Loading checks…</div>;
  const { task, evidence, links, usage, runs } = d.data;
  const required = requiredEvidenceFor(lanes, task.state, runs.at(-1)?.lane);
  return (
    <div className="stack-4">
      <GateCard acceptance={task.acceptance ?? []} rows={gateRows(required, evidence, task.fence)} evidence={evidence} />
      <RunsCard runs={runs} />
      <CostCard usage={usage} />
      <GitLinksCard links={links} />
    </div>
  );
}
