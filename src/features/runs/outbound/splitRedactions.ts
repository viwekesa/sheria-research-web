import type { RedactionLabel } from '../types';

export type Segment =
  { kind: 'text'; text: string } | { kind: 'redaction'; text: string; label: RedactionLabel };

/**
 * ASSUMPTION (contract is silent): the server marks each redaction in `redacted_question`
 * with a `[LABEL]` token such as `[KRA_PIN]`. Tolerates `[REDACTED:KRA_PIN]` and numbered
 * variants (`[EMAIL_1]`). Update here if the real format differs.
 */
const TOKEN = /\[(?:REDACTED[:_ -])?(KRA_PIN|EMAIL|PHONE|ID_NUMBER)(?:[_ -]?\d+)?\]/g;

export function splitRedactions(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const start = match.index;
    if (start > last) segments.push({ kind: 'text', text: text.slice(last, start) });
    segments.push({ kind: 'redaction', text: match[0], label: match[1] as RedactionLabel });
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ kind: 'text', text: text.slice(last) });
  return segments;
}

export function countRedactionSegments(segments: Segment[]): number {
  return segments.filter((s) => s.kind === 'redaction').length;
}
