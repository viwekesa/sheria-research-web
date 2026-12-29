import { HttpResponse } from 'msw';
import type { Approval, ApprovalDecision } from '@/features/runs/events';
import type { Run } from '@/features/runs/types';
import { NOTE } from './fixtures/note';
import { CASES, QUOTE_A, QUOTE_B } from './fixtures/cases';
import { runStore } from './runStore';

/**
 * Server-side run simulation for mocks. Keeps an event log per run so SSE reconnects can resume
 * from Last-Event-ID. Scenarios are picked by a marker in the question: #expiry, #failed.
 */
export type Scenario = 'happy' | 'expiry' | 'failed';

export const simConfig = {
  stepMs: 700,
  approvalTtlMs: 120_000,
  expiryTtlMs: 8_000,
};

interface Entry {
  id: number;
  event: string;
  data: unknown;
}
type ApprovalState = 'pending' | ApprovalDecision;

interface Sim {
  scenario: Scenario;
  log: Entry[];
  listeners: Set<() => void>;
  approvals: Map<string, { approval: Approval; state: ApprovalState }>;
  idempotent: Map<string, Run>;
  started: boolean;
}

const sims = new Map<string, Sim>();
const timers = new Set<ReturnType<typeof setTimeout>>();

const now = () => new Date().toISOString();

export function scenarioFrom(question: string): Scenario {
  if (/#expiry\b/i.test(question)) return 'expiry';
  if (/#failed\b/i.test(question)) return 'failed';
  return 'happy';
}

export function registerSim(runId: string, scenario: Scenario): void {
  sims.set(runId, {
    scenario,
    log: [],
    listeners: new Set(),
    approvals: new Map(),
    idempotent: new Map(),
    started: false,
  });
}

export const getSim = (runId: string) => sims.get(runId);

export function resetSims(): void {
  timers.forEach(clearTimeout);
  timers.clear();
  sims.clear();
}

function after(ms: number, fn: () => void): void {
  const t = setTimeout(() => {
    timers.delete(t);
    fn();
  }, ms);
  timers.add(t);
}

function emit(runId: string, event: string, data: unknown): void {
  const sim = sims.get(runId);
  if (!sim) return;
  sim.log.push({ id: sim.log.length + 1, event, data });
  sim.listeners.forEach((l) => l());
}

function patch(runId: string, change: Partial<Run>): Run {
  const run = runStore.get(runId);
  if (!run) throw new Error('unknown run');
  return runStore.put({ ...run, ...change, updated_at: now() });
}

function setStatus(runId: string, status: Run['status'], extra: Partial<Run> = {}): void {
  patch(runId, { status, ...extra });
  emit(runId, 'run.status', { status });
}

export function startSim(runId: string): void {
  const sim = sims.get(runId);
  if (!sim || sim.started) return;
  sim.started = true;
  const step = simConfig.stepMs;

  emit(runId, 'run.status', { status: 'running' });
  after(step, () => emit(runId, 'run.progress', { message: 'Searching the corpus' }));
  after(step * 2, () => emit(runId, 'run.progress', { message: 'Reading [2021] KECA 100 (KLR)' }));
  after(step * 3, () => emit(runId, 'run.progress', { message: 'Reading [2019] KEHC 2010 (KLR)' }));

  if (sim.scenario === 'failed') {
    after(step * 4, () => {
      const reason = 'The search service was unavailable (synthetic failure).';
      patch(runId, { status: 'failed', failure_reason: reason });
      emit(runId, 'run.failed', { reason });
    });
    return;
  }
  after(step * 4, () => requestApprovals(runId));
}

function requestApprovals(runId: string): void {
  const sim = sims.get(runId);
  if (!sim || runStore.get(runId)?.status !== 'running') return;
  const ttl = sim.scenario === 'expiry' ? simConfig.expiryTtlMs : simConfig.approvalTtlMs;
  const expires_at = new Date(Date.now() + ttl).toISOString();

  const specs: Array<[string, string, string]> = [
    [
      '[2021] KECA 100 (KLR)',
      'Acceptance of rent after notice of termination waives the breach.',
      QUOTE_A,
    ],
    [
      '[2019] KEHC 2010 (KLR)',
      "Terms of an unwritten tenancy are inferred from the parties' conduct.",
      QUOTE_B,
    ],
  ];
  const approvals: Approval[] = specs.map(([citation, proposition, quote]) => {
    const c = CASES[citation];
    if (!c) throw new Error('missing fixture');
    return {
      id: crypto.randomUUID(),
      kind: 'authority',
      case: { citation, title: c.title, court: c.court, weight: c.weight },
      proposition,
      quoted_passage: quote,
      relevance: 'Directly addresses the issue raised in the question.',
      expires_at,
    };
  });

  patch(runId, { status: 'awaiting_authority_approval', pending_approvals: approvals, expires_at });
  for (const approval of approvals) {
    sim.approvals.set(approval.id, { approval, state: 'pending' });
    emit(runId, 'approval.requested', approval);
    after(ttl, () => resolveApproval(runId, approval.id, 'expired'));
  }
  emit(runId, 'run.status', { status: 'awaiting_authority_approval' });
}

/** Returns false when the approval is not pending (already decided or expired). */
export function resolveApproval(
  runId: string,
  approvalId: string,
  decision: ApprovalDecision,
): boolean {
  const sim = sims.get(runId);
  const entry = sim?.approvals.get(approvalId);
  const run = runStore.get(runId);
  if (!sim || !entry || !run || entry.state !== 'pending') return false;

  entry.state = decision;
  const pending = run.pending_approvals.filter((a) => a.id !== approvalId);
  patch(runId, { pending_approvals: pending, expires_at: pending[0]?.expires_at ?? null });
  emit(runId, 'approval.resolved', { approval_id: approvalId, decision });

  if (pending.length === 0) {
    const states = [...sim.approvals.values()].map((a) => a.state);
    if (states.every((s) => s === 'expired')) {
      setStatus(runId, 'expired', { expires_at: null });
      return true;
    }
    setStatus(runId, 'running');
    after(simConfig.stepMs, () =>
      emit(runId, 'run.progress', { message: 'Drafting the research note' }),
    );
    after(simConfig.stepMs * 2, () => {
      patch(runId, { status: 'completed', note: NOTE, expires_at: null });
      emit(runId, 'run.status', { status: 'completed' });
      emit(runId, 'run.completed', { run_id: runId });
    });
  }
  return true;
}

export function cancelSim(runId: string): void {
  if (!sims.has(runId)) return;
  setStatus(runId, 'cancelled', { pending_approvals: [], expires_at: null });
}

const TERMINAL_EVENTS = new Set(['run.completed', 'run.failed']);

/** SSE response replaying the log after `lastEventId`, then following live until terminal. */
export function eventStream(
  runId: string,
  lastEventId: string | null,
  signal: AbortSignal,
): Response {
  const sim = sims.get(runId);
  if (!sim) {
    return HttpResponse.json(
      { type: 'run.not_found', title: 'Run not found', status: 404 },
      { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
    );
  }
  const live: Sim = sim;
  const encoder = new TextEncoder();
  let sent = Number(lastEventId ?? 0) || 0;

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        live.listeners.delete(flush);
        try {
          controller.close();
        } catch {
          // already closed by the consumer
        }
      };
      function flush() {
        if (closed) return;
        for (const entry of live.log.slice(sent)) {
          sent = entry.id;
          controller.enqueue(
            encoder.encode(
              `id: ${entry.id}\nevent: ${entry.event}\ndata: ${JSON.stringify(entry.data)}\n\n`,
            ),
          );
          const terminalStatus =
            entry.event === 'run.status' &&
            ['cancelled', 'expired'].includes((entry.data as { status: string }).status);
          if (TERMINAL_EVENTS.has(entry.event) || terminalStatus) {
            close();
            return;
          }
        }
      }
      live.listeners.add(flush);
      signal.addEventListener('abort', close);
      controller.enqueue(encoder.encode(': connected\n\n'));
      flush();
    },
  });

  return new HttpResponse(body, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  });
}
