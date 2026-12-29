import createClient, { type Middleware } from 'openapi-fetch';
import { getToken, notifyUnauthorized } from '@/auth/token';
import type { paths } from './generated/schema';
import { toApiError } from './problem';

const configuredBase = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

/** Request construction needs an absolute URL outside the browser (tests), so resolve it. */
function resolveBase(base: string): string {
  const origin = globalThis.location?.origin ?? 'http://localhost';
  return new URL(base, origin).toString().replace(/\/$/, '');
}

const auth: Middleware = {
  onRequest({ request }) {
    const token = getToken();
    if (token) request.headers.set('Authorization', `Bearer ${token}`);
    return request;
  },
  onResponse({ response }) {
    // A rejected token means the session is over; let the auth layer decide what to do.
    if (response.status === 401 && getToken()) notifyUnauthorized();
    return response;
  },
};

/** Absolute URL for an API path (used by the SSE reader, which can't go through openapi-fetch). */
export const apiUrl = (path: string): string => `${resolveBase(configuredBase)}${path}`;

export const api = createClient<paths>({
  baseUrl: resolveBase(configuredBase),
  // Resolve fetch per call, not at import time, so MSW (which patches it later) can intercept.
  fetch: (request) => globalThis.fetch(request),
});
api.use(auth);

interface Result<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Resolve to the data or throw an ApiError (problem+json). */
export async function unwrap<T>(request: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok || data === undefined) throw toApiError(error, response);
  return data;
}

/** One key per user action; reuse it when retrying that same action. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
