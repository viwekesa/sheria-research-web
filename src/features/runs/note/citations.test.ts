import { splitCitations, statusLookup, type AuditEntry } from './citations';

const audit: AuditEntry[] = [
  { citation: '[2021] KECA 100 (KLR)', status: 'VERIFIED' },
  { citation: '[2019] KEHC 2010 (KLR)', status: 'PARTIAL' },
];

describe('citation matching', () => {
  it('badges known citations with their audited status', () => {
    const segs = splitCitations('See [2021] KECA 100 (KLR) and [2019] KEHC 2010 (KLR).', audit);
    expect(segs.filter((s) => s.kind === 'citation')).toEqual([
      { kind: 'citation', text: '[2021] KECA 100 (KLR)', status: 'VERIFIED' },
      { kind: 'citation', text: '[2019] KEHC 2010 (KLR)', status: 'PARTIAL' },
    ]);
  });

  it('treats a citation missing from the audit as UNVERIFIED', () => {
    const segs = splitCitations('Relies on [2015] KESC 7 (KLR).', audit);
    expect(segs[1]).toEqual({
      kind: 'citation',
      text: '[2015] KESC 7 (KLR)',
      status: 'UNVERIFIED',
    });
  });

  it('tolerates whitespace and case differences when looking up the audit', () => {
    expect(statusLookup(audit)('[2021]  keca 100 (klr)')).toBe('VERIFIED');
  });

  it('matches audited citations in formats the generic pattern would miss', () => {
    const custom: AuditEntry[] = [{ citation: 'Test v Example [2020] eKLR', status: 'VERIFIED' }];
    const segs = splitCitations('As in Test v Example [2020] eKLR the court held.', custom);
    expect(segs.find((s) => s.kind === 'citation')).toMatchObject({
      text: 'Test v Example [2020] eKLR',
      status: 'VERIFIED',
    });
  });

  it('leaves ordinary text and unrelated brackets alone', () => {
    expect(splitCitations('Plain text [see below] only.', [])).toEqual([
      { kind: 'text', text: 'Plain text [see below] only.' },
    ]);
  });
});
