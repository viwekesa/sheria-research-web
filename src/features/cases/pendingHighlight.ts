/**
 * One-shot, in-memory hand-off of "highlight this passage" from an approval card or a note to the
 * judgment viewer. Deliberately not in the URL, router state or web storage: judgment text must
 * not be persisted by the browser (CLAUDE.md rule 1). Opening the viewer in a new tab loses it.
 */
let pending: { citation: string; quote: string } | null = null;

export function setPendingHighlight(citation: string, quote: string): void {
  pending = { citation, quote };
}

export function peekPendingHighlight(citation: string): string | null {
  return pending && pending.citation === citation ? pending.quote : null;
}

export function clearPendingHighlight(): void {
  pending = null;
}
