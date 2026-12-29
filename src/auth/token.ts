/**
 * In-memory bearer token. Never persisted (CLAUDE.md rule 1 / no web storage).
 *
 * Dev stub (VITE_APP_ENV=dev only): the token is `dev.<role>`; pick the role with `?role=admin`
 * in the URL. In every other environment the token comes from OIDC (see AuthProvider).
 */
export type DevRole = 'advocate' | 'admin' | 'compliance';

let token: string | null = null;

export function getToken(): string | null {
  return token;
}

export function setToken(next: string | null): void {
  token = next;
}

export function initDevToken(search: string): void {
  if (import.meta.env.VITE_APP_ENV !== 'dev') return;
  const requested = new URLSearchParams(search).get('role');
  const role: DevRole =
    requested === 'admin' || requested === 'compliance' ? requested : 'advocate';
  setToken(`dev.${role}`);
}

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();

/** The API (or event stream) answered 401 to a request that carried a token. */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function notifyUnauthorized(): void {
  unauthorizedListeners.forEach((l) => l());
}
