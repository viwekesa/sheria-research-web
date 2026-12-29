import { countRedactionSegments, splitRedactions } from './splitRedactions';

describe('splitRedactions', () => {
  it('splits text around redaction tokens', () => {
    expect(splitRedactions('Pay [KRA_PIN] and email [EMAIL].')).toEqual([
      { kind: 'text', text: 'Pay ' },
      { kind: 'redaction', text: '[KRA_PIN]', label: 'KRA_PIN' },
      { kind: 'text', text: ' and email ' },
      { kind: 'redaction', text: '[EMAIL]', label: 'EMAIL' },
      { kind: 'text', text: '.' },
    ]);
  });

  it('accepts numbered and REDACTED-prefixed variants', () => {
    const segs = splitRedactions('[EMAIL_2] [REDACTED:PHONE]');
    expect(countRedactionSegments(segs)).toBe(2);
  });

  it('leaves unknown brackets and plain text alone', () => {
    expect(splitRedactions('See [2021] KECA 100 (KLR)')).toEqual([
      { kind: 'text', text: 'See [2021] KECA 100 (KLR)' },
    ]);
  });

  it('handles an empty string', () => {
    expect(splitRedactions('')).toEqual([]);
  });
});
