import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// CLAUDE.md rule 1 backstop (ESLint also enforces this): no web storage or console in app source.
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'generated' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('no client-side persistence or logging of sensitive content', () => {
  const files = sources('src');
  const banned = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\./,
    /document\.cookie/,
  ];

  it.each(banned.map((re) => [String(re), re] as const))('no %s', (_label, re) => {
    const offenders = files.filter((f) => re.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
