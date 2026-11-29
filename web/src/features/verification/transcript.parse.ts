import { type } from 'arktype';

// Turns a run's raw transcript (one JSON event per line, as Claude Code's stream-json or Codex's exec --json
// print it) into entries a person can read. A line no schema here knows stays visible as raw text.

export type TranscriptEntryKind = 'start' | 'message' | 'tool' | 'tool-output' | 'result' | 'raw';
export type TranscriptEntry = { kind: TranscriptEntryKind; title: string; body: string };

const contentBlock = type({ type: 'string', 'text?': 'string', 'name?': 'string', 'input?': 'unknown', 'content?': 'unknown', '+': 'ignore' });
const claudeInit = type({ type: "'system'", subtype: "'init'", 'model?': 'string', 'session_id?': 'string', '+': 'ignore' });
const claudeTurn = type({ type: "'assistant' | 'user'", message: { content: contentBlock.array(), '+': 'ignore' }, '+': 'ignore' });
const claudeResult = type({
  type: "'result'", 'subtype?': 'string', 'result?': 'string', 'num_turns?': 'number', 'total_cost_usd?': 'number', '+': 'ignore',
});
const codexItem = type({
  type: "'item.completed' | 'item.started'",
  item: { type: 'string', 'text?': 'string', 'command?': 'string', 'aggregated_output?': 'string', 'changes?': 'unknown', '+': 'ignore' },
  '+': 'ignore',
});

const asText = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v, null, 2));
const clip = (s: string, max = 4000): string => (s.length > max ? `${s.slice(0, max)}\n… ${s.length - max} more characters` : s);

function parseLine(line: string): TranscriptEntry[] {
  let raw: unknown;
  try { raw = JSON.parse(line); } catch { return [{ kind: 'raw', title: 'Text', body: clip(line) }]; }

  const init = claudeInit(raw);
  if (!(init instanceof type.errors)) return [{ kind: 'start', title: 'Session started', body: init.model ? `Model ${init.model}` : '' }];

  const turn = claudeTurn(raw);
  if (!(turn instanceof type.errors)) {
    return turn.message.content.flatMap((b): TranscriptEntry[] => {
      if (b.type === 'text' && b.text) return [{ kind: 'message', title: turn.type === 'assistant' ? 'Agent' : 'Input', body: clip(b.text) }];
      if (b.type === 'tool_use') return [{ kind: 'tool', title: `Tool: ${b.name ?? 'unknown'}`, body: clip(asText(b.input)) }];
      if (b.type === 'tool_result') return [{ kind: 'tool-output', title: 'Tool output', body: clip(asText(b.content)) }];
      return [];
    });
  }

  const result = claudeResult(raw);
  if (!(result instanceof type.errors)) {
    const facts = [result.num_turns !== undefined && `${result.num_turns} turns`, result.subtype].filter(Boolean).join(' · ');
    return [{ kind: 'result', title: `Result${facts ? ` (${facts})` : ''}`, body: clip(result.result ?? '') }];
  }

  const item = codexItem(raw);
  if (!(item instanceof type.errors) && item.type === 'item.completed') {
    const it = item.item;
    if (it.type === 'agent_message') return [{ kind: 'message', title: 'Agent', body: clip(it.text ?? '') }];
    if (it.type === 'command_execution') return [{ kind: 'tool', title: `Command: ${it.command ?? ''}`, body: clip(it.aggregated_output ?? '') }];
    if (it.type === 'file_change') return [{ kind: 'tool', title: 'File change', body: clip(asText(it.changes)) }];
    return [];
  }
  return [];
}

export function parseTranscript(text: string): TranscriptEntry[] {
  return text.split('\n').filter((l) => l.trim() !== '').flatMap(parseLine);
}
