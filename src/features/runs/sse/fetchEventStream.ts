import { toApiError } from '@/api/problem';
import { notifyUnauthorized } from '@/auth/token';
import { SseParser, type SseMessage } from './parseSse';

export interface StreamOptions {
  url: string;
  token: string | null;
  lastEventId: string | null;
  signal: AbortSignal;
  onOpen: () => void;
  onMessage: (message: SseMessage) => void;
  fetchFn?: typeof fetch;
}

/**
 * Reads a Server-Sent Events stream with fetch, because native EventSource cannot send the
 * Authorization header. Resolves when the server closes the stream; throws on HTTP/network errors.
 */
export async function fetchEventStream(opts: StreamOptions): Promise<void> {
  const fetchFn = opts.fetchFn ?? ((input, init) => globalThis.fetch(input, init));
  const headers: Record<string, string> = { Accept: 'text/event-stream' };
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;
  if (opts.lastEventId) headers['Last-Event-ID'] = opts.lastEventId;

  const response = await fetchFn(opts.url, { headers, signal: opts.signal });
  if (!response.ok) {
    if (response.status === 401 && opts.token) notifyUnauthorized();
    const body: unknown = await response.json().catch(() => undefined);
    throw toApiError(body, response);
  }
  if (!response.headers.get('Content-Type')?.includes('text/event-stream') || !response.body) {
    throw new Error('Not an event stream');
  }

  opts.onOpen();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = new SseParser();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      for (const message of parser.push(decoder.decode(value, { stream: true }))) {
        opts.onMessage(message);
      }
    }
  } finally {
    reader.releaseLock();
  }
}
