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

// The single documented exception: PKCE transaction state across the sign-in redirect.
const OIDC_FILE = join('src', 'auth', 'oidc.ts');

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
    const offenders = files
      .filter((f) => !(f === OIDC_FILE && /sessionStorage/.test(String(re))))
      .filter((f) => re.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('confines sessionStorage in the OIDC file to the PKCE state store, with tokens in memory', () => {
    const source = readFileSync(OIDC_FILE, 'utf8');
    const code = source
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\/?\*)/.test(line))
      .join('\n');
    const uses = code.match(/sessionStorage/g) ?? [];
    expect(uses).toHaveLength(1);
    expect(source).toMatch(/stateStore:[^\n]*sessionStorage/);
    expect(source).toMatch(/userStore:[^\n]*InMemoryWebStorage/);
  });
});
