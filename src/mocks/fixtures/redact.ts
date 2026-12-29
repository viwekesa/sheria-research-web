import type { Redaction } from '@/features/runs/types';

/**
 * Mock of the server's redaction (synthetic). Like the real server it detects structured
 * identifiers only: personal NAMES ARE NOT DETECTED.
 * ASSUMPTION: the server replaces each hit with a `[LABEL]` token (contract doesn't say).
 */
const RULES: Array<{ label: Redaction['label']; re: RegExp }> = [
  { label: 'KRA_PIN', re: /\b[AP]\d{9}[A-Z]\b/g },
  { label: 'EMAIL', re: /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g },
  { label: 'PHONE', re: /(?:\+254|\b0)[17]\d{8}\b/g },
  { label: 'ID_NUMBER', re: /\bID\s*(?:No\.?|number)?\s*:?\s*\d{7,8}\b/gi },
];

export function redact(text: string): { redacted: string; redactions: Redaction[] } {
  let redacted = text;
  const redactions: Redaction[] = [];
  for (const { label, re } of RULES) {
    let count = 0;
    redacted = redacted.replace(re, () => {
      count += 1;
      return `[${label}]`;
    });
    if (count > 0) redactions.push({ label, count });
  }
  return { redacted, redactions };
}
