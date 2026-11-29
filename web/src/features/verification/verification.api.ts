import { type } from 'arktype';
import { get } from '../../lib/api';
import {
  chainReportSchema, runsPageSchema, scoresPageSchema, taskVerificationSchema, transcriptPageSchema,
  type ChainReport, type RunListItem, type Score, type TaskVerification, type TranscriptPage,
} from './verification.schema';

type Checker<T> = (input: unknown) => T | InstanceType<typeof type.errors>;

// Every response is checked against its schema, so a shape the UI does not expect fails here, with the reason,
// instead of somewhere inside a render.
async function fetchChecked<T>(path: string, check: Checker<T>): Promise<T> {
  const out = check(await get<unknown>(path));
  if (out instanceof type.errors) throw new Error(`GET ${path} returned an unexpected shape: ${out.summary}`);
  return out;
}

export type ScoreGrouping = 'adapter' | 'model' | 'principal' | 'lane';

export const fetchTaskVerification = (taskId: number): Promise<TaskVerification> =>
  fetchChecked(`/tasks/${taskId}`, taskVerificationSchema);

export const fetchRecentRuns = async (limit = 50): Promise<RunListItem[]> =>
  (await fetchChecked(`/runs?limit=${limit}`, runsPageSchema)).runs;

export const fetchScores = async (groupBy: ScoreGrouping): Promise<Score[]> =>
  (await fetchChecked(`/scores?group_by=${groupBy}`, scoresPageSchema)).scores;

export const fetchChainReport = (): Promise<ChainReport> => fetchChecked('/events/verify', chainReportSchema);

export const fetchTranscriptPage = (runId: number, afterSeq: number): Promise<TranscriptPage> =>
  fetchChecked(`/runs/${runId}?after_seq=${afterSeq}`, transcriptPageSchema);
