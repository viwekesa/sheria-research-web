import type { components } from '@/api/generated/schema';

type ResearchNote = components['schemas']['ResearchNote'];

// Synthetic note covering all three citation states (used from slice 4).
export const NOTE: ResearchNote = {
  markdown: [
    '# Research note (synthetic)',
    '',
    '## Question',
    'Whether acceptance of rent after a notice of termination waives the breach.',
    '',
    '## Analysis',
    'Acceptance of rent after notice is treated as waiver: [2021] KECA 100 (KLR).',
    'Where there is no written lease, terms are inferred from conduct: [2019] KEHC 2010 (KLR).',
    'A further proposition is said to follow from [2015] KESC 7 (KLR); check it before relying on it.',
  ].join('\n'),
  authorities: [
    {
      citation: '[2021] KECA 100 (KLR)',
      proposition: 'Acceptance of rent after notice of termination waives the breach.',
      quote:
        'A landlord who accepts rent after notice of termination is taken to have waived the breach relied upon.',
      note: 'Court of Appeal; binding.',
    },
    {
      citation: '[2019] KEHC 2010 (KLR)',
      proposition: 'Terms of an unwritten tenancy are inferred from conduct.',
      quote:
        'In the absence of a written lease, the court will infer the terms from the conduct of the parties.',
      note: 'High Court; persuasive.',
    },
  ],
  citation_audit: [
    { citation: '[2021] KECA 100 (KLR)', status: 'VERIFIED' },
    { citation: '[2019] KEHC 2010 (KLR)', status: 'PARTIAL' },
    { citation: '[2015] KESC 7 (KLR)', status: 'UNVERIFIED' },
  ],
  disclaimer: 'Research aid, not legal advice. Verify authorities and check subsequent history.',
};
