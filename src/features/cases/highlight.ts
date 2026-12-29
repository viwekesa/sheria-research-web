export interface Range {
  start: number;
  end: number;
}

export interface Paragraph {
  start: number;
  text: string;
}

export interface Piece {
  text: string;
  marked: boolean;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Finds the quote in the judgment: exact first, then tolerating differences in whitespace. */
export function findQuote(text: string, quote: string): Range | null {
  const q = quote.trim();
  if (!q) return null;
  const exact = text.indexOf(q);
  if (exact !== -1) return { start: exact, end: exact + q.length };

  const loose = new RegExp(q.split(/\s+/).map(escapeRe).join('\\s+'));
  const m = loose.exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

/** Splits on blank lines, remembering each paragraph's offset in the full text. */
export function splitParagraphs(text: string): Paragraph[] {
  const out: Paragraph[] = [];
  let pos = 0;
  for (const part of text.split(/\n{2,}/)) {
    const start = text.indexOf(part, pos);
    if (part.trim()) out.push({ start, text: part });
    pos = start + part.length;
  }
  return out;
}

/** The marked and unmarked pieces of one paragraph for a (possibly multi-paragraph) range. */
export function piecesFor(par: Paragraph, range: Range | null): Piece[] {
  const end = par.start + par.text.length;
  if (!range || range.end <= par.start || range.start >= end)
    return [{ text: par.text, marked: false }];
  const from = Math.max(range.start, par.start) - par.start;
  const to = Math.min(range.end, end) - par.start;
  return [
    { text: par.text.slice(0, from), marked: false },
    { text: par.text.slice(from, to), marked: true },
    { text: par.text.slice(to), marked: false },
  ].filter((p) => p.text.length > 0);
}
