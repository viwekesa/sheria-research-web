import type { components } from '@/api/generated/schema';

type Case = components['schemas']['Case'];

// SYNTHETIC judgments and citations only (CLAUDE.md rule 7). Not real law.
export const QUOTE_A =
  'A landlord who accepts rent after notice of termination is taken to have waived the breach relied upon.';
export const QUOTE_B =
  'In the absence of a written lease, the court will infer the terms from the conduct of the parties.';

const FILLER = (n: number) =>
  Array.from(
    { length: n },
    (_, i) =>
      `The court has considered the submissions of counsel at paragraph ${i + 1} and the authorities cited, none of which is a real decision. This text exists only to give the viewer realistic surrounding context.`,
  ).join(' ');

export const CASES: Record<string, Case> = {
  '[2021] KECA 100 (KLR)': {
    citation: '[2021] KECA 100 (KLR)',
    title: 'Mwangi Test v Njeri Example',
    court: 'Court of Appeal',
    year: 2021,
    weight: 'Binding',
    text: `JUDGMENT OF THE COURT (SYNTHETIC)\n\n${FILLER(3)}\n\nOn waiver, we hold as follows. ${QUOTE_A} That principle applies with equal force to periodic tenancies.\n\n${FILLER(3)}`,
  },
  '[2019] KEHC 2010 (KLR)': {
    citation: '[2019] KEHC 2010 (KLR)',
    title: 'Otieno Sample v Kamau Demo Ltd',
    court: 'High Court',
    year: 2019,
    weight: 'Persuasive',
    text: `JUDGMENT (SYNTHETIC)\n\n${FILLER(3)}\n\nOn the terms of the tenancy, the position is this. ${QUOTE_B} The parties' history of payment is therefore decisive.\n\n${FILLER(3)}`,
  },
};

const CONTEXT_CHARS = 280;

export function contextFor(citation: string, quote: string) {
  const judgment = CASES[citation];
  if (!judgment) return null;
  const at = judgment.text.indexOf(quote);
  if (at === -1) return null;
  return {
    before: judgment.text.slice(Math.max(0, at - CONTEXT_CHARS), at),
    match: quote,
    after: judgment.text.slice(at + quote.length, at + quote.length + CONTEXT_CHARS),
  };
}

// --- More synthetic judgments so search and filters have something to work on. ---
const MORE: Array<[string, string, string, number, 'Binding' | 'Persuasive', string]> = [
  [
    '[2022] KESC 14 (KLR)',
    'Kiprop Sample v Atieno Demo',
    'Supreme Court',
    2022,
    'Binding',
    'On the doctrine of legitimate expectation in public employment, the principle is settled.',
  ],
  [
    '[2020] KECA 311 (KLR)',
    'Ndungu Test Ltd v Chebet Example',
    'Court of Appeal',
    2020,
    'Binding',
    'A contract for the sale of land must be in writing and the writing must be signed by the parties.',
  ],
  [
    '[2018] KEELC 77 (KLR)',
    'Abdi Sample v Registrar Demo',
    'Environment and Land Court',
    2018,
    'Persuasive',
    'Where a title is impeached for fraud, the particulars of fraud must be specifically pleaded and proved.',
  ],
  [
    '[2021] KEELRC 902 (KLR)',
    'Wafula Test v Mombasa Demo Holdings',
    'Employment and Labour Relations Court',
    2021,
    'Persuasive',
    'An employer terminating on grounds of poor performance must show a fair procedure was followed.',
  ],
  [
    '[2017] KEHC 5521 (KLR)',
    'Cheruiyot Example v Njoroge Sample',
    'High Court',
    2017,
    'Persuasive',
    'Damages in negligence are compensatory, and the plaintiff must prove the loss on a balance of probabilities.',
  ],
  [
    '[2023] KECA 45 (KLR)',
    'Mutua Demo v Hassan Test',
    'Court of Appeal',
    2023,
    'Binding',
    'A tenant in possession after expiry of a fixed term becomes a periodic tenant where rent continues to be accepted.',
  ],
];

for (const [citation, title, court, year, weight, holding] of MORE) {
  CASES[citation] = {
    citation,
    title,
    court,
    year,
    weight,
    text: `JUDGMENT (SYNTHETIC)\n\n${FILLER(2)}\n\nOur holding is as follows. ${holding}\n\n${FILLER(2)}`,
  };
}

export function searchCases(opts: {
  query: string;
  court: string;
  yearFrom: number | null;
  yearTo: number | null;
}) {
  const q = opts.query.trim().toLowerCase();
  const rows = Object.values(CASES)
    .filter((c) => !opts.court || c.court === opts.court)
    .filter(
      (c) =>
        (opts.yearFrom === null || c.year >= opts.yearFrom) &&
        (opts.yearTo === null || c.year <= opts.yearTo),
    )
    .map((c) => {
      const haystack = `${c.title} ${c.citation} ${c.text}`.toLowerCase();
      const at = q ? c.text.toLowerCase().indexOf(q) : -1;
      const hits = q ? haystack.split(q).length - 1 : 0;
      return { c, hits, at };
    })
    .filter((r) => !q || r.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.c.year - a.c.year);
  return rows.map(({ c, hits, at }) => ({
    citation: c.citation,
    title: c.title,
    court: c.court,
    year: c.year,
    weight: c.weight,
    ...(at >= 0 ? { snippet: `…${c.text.slice(Math.max(0, at - 80), at + q.length + 120)}…` } : {}),
    ...(q ? { relevance_score: Math.min(1, hits / 5) } : {}),
  }));
}
