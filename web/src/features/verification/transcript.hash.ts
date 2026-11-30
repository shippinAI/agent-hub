import { fetchTranscriptPage } from './verification.api';
import type { Run } from './verification.schema';

export type TranscriptChunk = { seq: number; body: string };
export type TranscriptCheck =
  | { state: 'match'; sha256: string; bytes: number; chunks: TranscriptChunk[] }
  | { state: 'mismatch'; sha256: string; expected: string; bytes: number; chunks: TranscriptChunk[] }
  | { state: 'unhashed'; reason: string; chunks: TranscriptChunk[] };

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// loadAndCheckTranscript reads every page of a run's transcript and hashes it in the browser the way FinishRun
// does on the server (sha256 over the chunk bodies in seq order), so the page shows a checked hash, not a claim.
export async function loadAndCheckTranscript(run: Run): Promise<TranscriptCheck> {
  const chunks: TranscriptChunk[] = [];
  let after = -1;
  let more = true;
  while (more) {
    const page = await fetchTranscriptPage(run.id, after);
    chunks.push(...page.chunks);
    more = page.more && page.chunks.length > 0;
    if (page.chunks.length > 0) after = page.chunks[page.chunks.length - 1].seq;
  }
  if (run.status === 'running') return { state: 'unhashed', reason: 'The run is still going, so it has no final hash yet.', chunks };
  if (!run.transcript_sha256) return { state: 'unhashed', reason: 'The run finished without a transcript.', chunks };
  if (!globalThis.crypto?.subtle) return { state: 'unhashed', reason: 'This browser hashes only over https or on localhost.', chunks };
  const text = chunks.map((c) => c.body).join('');
  const sha256 = await sha256Hex(text);
  const bytes = new TextEncoder().encode(text).length;
  return sha256 === run.transcript_sha256
    ? { state: 'match', sha256, bytes, chunks }
    : { state: 'mismatch', sha256, expected: run.transcript_sha256, bytes, chunks };
}
