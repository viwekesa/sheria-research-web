import type { Root } from 'mdast';
import type { CitationStatus } from '@/components/CitationBadge';

export interface AuditEntry {
  citation: string;
  status: CitationStatus;
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const key = (s: string) => squash(s).toLowerCase();

/** Neutral citations like "[2021] KECA 100 (KLR)" or "[2019] eKLR", for ones the audit missed. */
const GENERIC = String.raw`\[\d{4}\]\s+[A-Za-z]+(?:\s+\d+)?(?:\s+\([A-Za-z]+\))?`;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function statusLookup(audit: AuditEntry[]): (citation: string) => CitationStatus {
  const map = new Map(audit.map((a) => [key(a.citation), a.status]));
  // A citation the audit does not mention was not checked: treat it as unverified.
  return (citation) => map.get(key(citation)) ?? 'UNVERIFIED';
}

export type CitationSegment =
  { kind: 'text'; text: string } | { kind: 'citation'; text: string; status: CitationStatus };

export function splitCitations(text: string, audit: AuditEntry[]): CitationSegment[] {
  const known = [...audit.map((a) => squash(a.citation))]
    .sort((a, b) => b.length - a.length)
    .map((c) => escapeRe(c).replace(/ /g, String.raw`\s+`));
  const re = new RegExp([...known, GENERIC].join('|'), 'g');
  const statusFor = statusLookup(audit);

  const out: CitationSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) });
    out.push({ kind: 'citation', text: m[0], status: statusFor(m[0]) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
  data?: Record<string, unknown>;
}

/**
 * remark plugin: replaces citations inside text with <cite-badge> nodes. Code is untouched and
 * link labels are skipped (a badge inside a link would be a nested interactive control).
 */
export function remarkCitations(audit: AuditEntry[]) {
  return () => (tree: Root) => {
    const walk = (node: MdNode): void => {
      if (!node.children || node.type === 'link' || node.type === 'linkReference') return;
      const next: MdNode[] = [];
      for (const child of node.children) {
        if (child.type !== 'text' || child.value === undefined) {
          walk(child);
          next.push(child);
          continue;
        }
        for (const seg of splitCitations(child.value, audit)) {
          next.push(
            seg.kind === 'text'
              ? { type: 'text', value: seg.text }
              : {
                  type: 'text',
                  value: seg.text,
                  data: {
                    hName: 'cite-badge',
                    hProperties: { citation: seg.text, status: seg.status },
                    hChildren: [{ type: 'text', value: seg.text }],
                  },
                },
          );
        }
      }
      node.children = next;
    };
    walk(tree as unknown as MdNode);
  };
}
