import { backoffMs, LOOP, runEventLoop, type Connection, type LoopDeps } from './eventLoop';

interface Harness {
  deps: LoopDeps;
  states: Connection[];
  streamCalls: Array<string | null>;
  polls: { count: number };
  sleeps: number[];
  setTerminal: () => void;
  controller: AbortController;
}

/** `script` decides what each stream attempt does: 'fail', 'open-then-close' or 'terminal'. */
function harness(script: Array<'fail' | 'open-then-close' | 'terminal'>): Harness {
  const states: Connection[] = [];
  const streamCalls: Array<string | null> = [];
  const polls = { count: 0 };
  const sleeps: number[] = [];
  let terminal = false;
  let lastId: string | null = null;
  let attempt = 0;
  const controller = new AbortController();

  const deps: LoopDeps = {
    stream: async ({ lastEventId, onOpen }) => {
      streamCalls.push(lastEventId);
      const step = script[attempt++] ?? 'fail';
      if (step === 'fail') throw new Error('network');
      onOpen();
      lastId = String(attempt);
      if (step === 'terminal') terminal = true;
    },
    poll: async () => {
      polls.count += 1;
      if (polls.count >= 4 && script.includes('fail')) terminal = true; // run finishes during polling
    },
    isTerminal: () => terminal,
    getLastEventId: () => lastId,
    onConnection: (s) => states.push(s),
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    random: () => 1,
    isHidden: () => false,
  };
  return {
    deps,
    states,
    streamCalls,
    polls,
    sleeps,
    setTerminal: () => (terminal = true),
    controller,
  };
}

describe('runEventLoop', () => {
  it('stops after a stream that ends in a terminal state', async () => {
    const h = harness(['terminal']);
    await runEventLoop(h.deps, h.controller.signal);
    expect(h.streamCalls).toEqual([null]);
    expect(h.states).toEqual(['connecting', 'live']);
  });

  it('reconnects after a clean close, resuming with Last-Event-ID and refetching first', async () => {
    const h = harness(['open-then-close', 'terminal']);
    await runEventLoop(h.deps, h.controller.signal);
    expect(h.streamCalls).toEqual([null, '1']);
    expect(h.polls.count).toBe(1);
    expect(h.sleeps).toEqual([LOOP.cleanCloseDelayMs]);
  });

  it('backs off with jitter after failures and reports reconnecting', async () => {
    const h = harness(['fail', 'fail', 'terminal']);
    await runEventLoop(h.deps, h.controller.signal);
    expect(h.states).toContain('reconnecting');
    expect(h.sleeps).toEqual([backoffMs(1, 1), backoffMs(2, 1)]);
    expect(backoffMs(1, 1)).toBe(1000);
    expect(backoffMs(2, 1)).toBe(2000);
    expect(backoffMs(20, 1)).toBe(LOOP.maxDelayMs);
    expect(backoffMs(1, 0)).toBe(500);
  });

  it('falls back to polling after repeated failures, and finishes when the run does', async () => {
    const h = harness(['fail', 'fail', 'fail']);
    await runEventLoop(h.deps, h.controller.signal);
    expect(h.states).toContain('polling');
    expect(h.polls.count).toBeGreaterThanOrEqual(4);
    expect(h.streamCalls).toHaveLength(3);
  });

  it('does not poll while the tab is hidden', async () => {
    const h = harness(['fail', 'fail', 'fail']);
    let hiddenChecks = 0;
    h.deps.isHidden = () => {
      hiddenChecks += 1;
      return true;
    };
    h.deps.sleep = async (ms, signal) => {
      h.sleeps.push(ms);
      if (h.sleeps.length > 12) h.controller.abort();
      void signal;
    };
    await runEventLoop(h.deps, h.controller.signal);
    expect(hiddenChecks).toBeGreaterThan(0);
    // Only the three reconnect reconciliations (before attempts 2, 3 and 4); none in the polling window.
    expect(h.polls.count).toBe(3);
  });

  it('exits quietly when aborted', async () => {
    const h = harness(['fail']);
    h.controller.abort();
    await runEventLoop(h.deps, h.controller.signal);
    expect(h.streamCalls).toEqual([]);
  });
});
