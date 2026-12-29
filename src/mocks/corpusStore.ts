import { CASES } from './fixtures/cases';

/**
 * Mock corpus state. Upload outcomes are decided by the file name so tests are deterministic:
 * a name containing "nocite" has no recognisable citation; a name seen before is a duplicate;
 * anything else is ingested (counted under a synthetic court and year).
 */
export type UploadResult = 'ingested' | 'skipped_no_citation' | 'duplicate';

const seen = new Set<string>();
const added = { count: 0 };
const skipped: Array<{ filename: string; reason: string }> = [];

export const corpusStore = {
  ingest(filename: string): UploadResult {
    if (/nocite/i.test(filename)) {
      skipped.push({ filename, reason: 'No citation found in the file' });
      return 'skipped_no_citation';
    }
    if (seen.has(filename)) return 'duplicate';
    seen.add(filename);
    added.count += 1;
    return 'ingested';
  },
  stats() {
    const byCourt = new Map<string, number>();
    const byYear = new Map<number, number>();
    for (const c of Object.values(CASES)) {
      byCourt.set(c.court, (byCourt.get(c.court) ?? 0) + 1);
      byYear.set(c.year, (byYear.get(c.year) ?? 0) + 1);
    }
    if (added.count > 0) {
      byCourt.set('High Court', (byCourt.get('High Court') ?? 0) + added.count);
      byYear.set(2024, (byYear.get(2024) ?? 0) + added.count);
    }
    return {
      by_court: [...byCourt]
        .map(([court, count]) => ({ court, count }))
        .sort((a, b) => b.count - a.count),
      by_year: [...byYear]
        .map(([year, count]) => ({ year, count }))
        .sort((a, b) => b.year - a.year),
      skipped: [...skipped],
    };
  },
  reset() {
    seen.clear();
    skipped.length = 0;
    added.count = 0;
  },
};
