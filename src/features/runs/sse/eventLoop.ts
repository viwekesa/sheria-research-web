export type Connection = 'connecting' | 'live' | 'reconnecting' | 'polling';

export interface LoopDeps {
  /** Opens the stream and handles its messages itself; resolves when the server closes it. */
  stream(args: {
    lastEventId: string | null;
    onOpen: () => void;
    signal: AbortSignal;
  }): Promise<void>;
  /** Refetch the run from the server (reconciles anything missed). */
  poll(): Promise<void>;
  isTerminal(): boolean;
  getLastEventId(): string | null;
  onConnection(state: Connection): void;
  /** Resolves after `ms`, or early when aborted. */
  sleep(ms: number, signal: AbortSignal): Promise<void>;
  random(): number;
  isHidden(): boolean;
}

export const LOOP = {
  maxFailures: 3,
  baseDelayMs: 1000,
  maxDelayMs: 15_000,
  cleanCloseDelayMs: 500,
  pollWindowMs: 30_000,
  pollStartMs: 2000,
  pollMaxMs: 10_000,
} as const;

export function backoffMs(failures: number, random: number): number {
  const exp = Math.min(LOOP.baseDelayMs * 2 ** Math.max(0, failures - 1), LOOP.maxDelayMs);
  return Math.round(exp * (0.5 + random * 0.5)); // jitter: 50-100%
}

async function safePoll(deps: LoopDeps): Promise<void> {
  try {
    await deps.poll();
  } catch {
    // Polling is best effort; the loop retries. Errors are never logged (may hold sensitive text).
  }
}

/** Poll for a window (interval 2s growing to 10s; no requests while the tab is hidden). */
async function pollWindow(deps: LoopDeps, signal: AbortSignal): Promise<void> {
  let elapsed = 0;
  let interval: number = LOOP.pollStartMs;
  while (elapsed < LOOP.pollWindowMs && !signal.aborted && !deps.isTerminal()) {
    if (!deps.isHidden()) await safePoll(deps);
    if (deps.isTerminal()) return;
    await deps.sleep(interval, signal);
    elapsed += interval;
    interval = Math.min(Math.round(interval * 1.5), LOOP.pollMaxMs);
  }
}

/**
 * Keeps a run's live view in sync: SSE with Last-Event-ID resume and jittered backoff, a refetch
 * on every reconnect, and a polling fallback after repeated failures (SSE is retried afterwards).
 */
export async function runEventLoop(deps: LoopDeps, signal: AbortSignal): Promise<void> {
  let failures = 0;
  let attempts = 0;

  while (!signal.aborted && !deps.isTerminal()) {
    deps.onConnection(failures === 0 ? 'connecting' : 'reconnecting');
    if (attempts > 0) await safePoll(deps);
    if (signal.aborted || deps.isTerminal()) return;
    attempts += 1;

    try {
      await deps.stream({
        lastEventId: deps.getLastEventId(),
        signal,
        onOpen: () => {
          failures = 0;
          deps.onConnection('live');
        },
      });
    } catch {
      if (signal.aborted) return;
      failures += 1;
    }
    if (signal.aborted || deps.isTerminal()) return;

    if (failures >= LOOP.maxFailures) {
      deps.onConnection('polling');
      await pollWindow(deps, signal);
      failures = LOOP.maxFailures - 1; // one more failure sends us back to polling
    } else {
      await deps.sleep(
        failures === 0 ? LOOP.cleanCloseDelayMs : backoffMs(failures, deps.random()),
        signal,
      );
    }
  }
}
