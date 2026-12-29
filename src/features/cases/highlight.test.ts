import { findQuote, piecesFor, splitParagraphs } from './highlight';

describe('judgment highlighting helpers', () => {
  const text = 'First paragraph.\n\nSecond has the key passage in it.\n\nThird.';

  it('finds an exact quote', () => {
    const r = findQuote(text, 'key passage');
    expect(r && text.slice(r.start, r.end)).toBe('key passage');
  });

  it('finds a quote that differs only in whitespace', () => {
    const r = findQuote('The  court\nheld that\tit was fine.', 'court held that it');
    expect(r).not.toBeNull();
  });

  it('returns null when absent or empty', () => {
    expect(findQuote(text, 'not here')).toBeNull();
    expect(findQuote(text, '   ')).toBeNull();
  });

  it('keeps paragraph offsets so ranges map back correctly', () => {
    const pars = splitParagraphs(text);
    expect(pars.map((p) => p.text)).toEqual([
      'First paragraph.',
      'Second has the key passage in it.',
      'Third.',
    ]);
    const range = findQuote(text, 'key passage');
    const second = pars[1];
    expect(second && piecesFor(second, range)).toEqual([
      { text: 'Second has the ', marked: false },
      { text: 'key passage', marked: true },
      { text: ' in it.', marked: false },
    ]);
    expect(pars[0] && piecesFor(pars[0], range)).toEqual([
      { text: 'First paragraph.', marked: false },
    ]);
  });

  it('marks across a paragraph break', () => {
    const range = findQuote(text, 'paragraph.\n\nSecond');
    const pars = splitParagraphs(text);
    expect(pars[0] && piecesFor(pars[0], range).some((p) => p.marked)).toBe(true);
    expect(pars[1] && piecesFor(pars[1], range).some((p) => p.marked)).toBe(true);
  });
});
