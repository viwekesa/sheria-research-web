import { http, HttpResponse } from 'msw';
import type { components } from '@/api/generated/schema';
import type { Run } from '@/features/runs/types';
import { redact } from './fixtures/redact';
import { AUDIT_EVENTS } from './fixtures/audit';
import { CASES, contextFor, searchCases } from './fixtures/cases';
import { corpusStore } from './corpusStore';
import { runStore } from './runStore';
import {
  cancelSim,
  eventStream,
  getSim,
  registerSim,
  resolveApproval,
  scenarioFrom,
  startSim,
} from './sim';

type Me = components['schemas']['Me'];

// Synthetic data only (CLAUDE.md rule 7).
const FIRM = { id: 'firm-0001', name: 'Example & Partners LLP' };

const USERS: Record<Me['role'], Me> = {
  advocate: { id: 'user-adv', name: 'Amani Test', role: 'advocate', firm: FIRM },
  admin: { id: 'user-adm', name: 'Zuri Admin', role: 'admin', firm: FIRM },
  compliance: { id: 'user-cmp', name: 'Tendai Compliance', role: 'compliance', firm: FIRM },
};

export const API = '/api/v1';

function problem(status: number, type: string, title: string, instance: string, detail?: string) {
  return HttpResponse.json(
    { type, title, status, instance, ...(detail ? { detail } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

const notFound = (id: string) =>
  problem(404, 'run.not_found', 'Run not found', `${API}/runs/${id}`);

const wrongState = (run: Run) =>
  problem(
    409,
    'run.invalid_state',
    'Action not allowed in this state',
    `${API}/runs/${run.id}`,
    `The run is currently "${run.status}".`,
  );

const now = () => new Date().toISOString();

/** Mirrors the real server: the UI hides links, but access is enforced here (403 problem+json). */
function requireRole(request: Request, role: Me['role']) {
  if (roleFromAuth(request.headers.get('Authorization')) === role) return null;
  return problem(403, 'auth.forbidden', 'You do not have access', new URL(request.url).pathname);
}

function decodeCitation(raw: string): string {
  try {
    return raw.includes('%') ? decodeURIComponent(raw) : raw;
  } catch {
    return raw;
  }
}

/** A decision is only valid while the approval is pending; expired means treated as denied. */
function checkPending(runId: string, approvalId: string) {
  const entry = getSim(runId)?.approvals.get(approvalId);
  const instance = `${API}/runs/${runId}/authorities/${approvalId}`;
  if (!entry) return problem(404, 'approval.not_found', 'Approval not found', instance);
  if (entry.state === 'expired') {
    return problem(
      409,
      'approval.expired',
      'This approval expired',
      instance,
      'It was treated as denied.',
    );
  }
  if (entry.state !== 'pending') {
    return problem(409, 'approval.already_decided', 'Already decided', instance);
  }
  return null;
}

function roleFromAuth(header: string | null): Me['role'] | null {
  const match = /^Bearer dev\.(advocate|admin|compliance)$/.exec(header ?? '');
  return (match?.[1] as Me['role'] | undefined) ?? null;
}

export const handlers = [
  http.get(`${API}/health`, () => HttpResponse.json({ status: 'ok' })),

  http.get(`${API}/me`, ({ request }) => {
    const role = roleFromAuth(request.headers.get('Authorization'));
    if (!role) {
      return HttpResponse.json(
        { type: 'auth.unauthorized', title: 'Unauthorized', status: 401, instance: `${API}/me` },
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }
    return HttpResponse.json(USERS[role]);
  }),
  http.post(`${API}/runs`, async ({ request }) => {
    const body = (await request.json()) as { question?: string; matter_ref?: string };
    if (!body.question?.trim()) {
      return problem(422, 'run.invalid_question', 'Question is required', `${API}/runs`);
    }
    const { redacted, redactions } = redact(body.question);
    const run = runStore.put({
      id: crypto.randomUUID(),
      status: 'awaiting_outbound_approval',
      matter_ref: body.matter_ref?.trim() || null,
      redacted_question: redacted,
      redactions,
      pending_approvals: [],
      note: null,
      failure_reason: null,
      created_at: now(),
      updated_at: now(),
      expires_at: null,
    });
    registerSim(run.id, scenarioFrom(body.question));
    return HttpResponse.json(run, { status: 201 });
  }),

  http.post(`${API}/admin/corpus`, async ({ request }) => {
    const denied = requireRole(request, 'admin');
    if (denied) return denied;
    const form = await request.formData();
    const files = form.getAll('files').filter((f): f is File => typeof f !== 'string');
    if (files.length === 0) {
      return problem(422, 'corpus.no_files', 'No files were uploaded', `${API}/admin/corpus`);
    }
    return HttpResponse.json({
      results: files.map((f) => ({ filename: f.name, result: corpusStore.ingest(f.name) })),
    });
  }),

  http.get(`${API}/admin/corpus/stats`, ({ request }) => {
    const denied = requireRole(request, 'admin');
    return denied ?? HttpResponse.json(corpusStore.stats());
  }),

  http.get(`${API}/audit`, ({ request }) => {
    const denied = requireRole(request, 'compliance');
    if (denied) return denied;
    const q = new URL(request.url).searchParams;
    const limit = Number(q.get('limit') ?? 20);
    const offset = Number(q.get('cursor') ?? 0);
    const actor = q.get('actor')?.toLowerCase();
    const rows = AUDIT_EVENTS.filter((e) => !q.get('run_id') || e.run_id === q.get('run_id'))
      .filter((e) => !actor || e.actor.toLowerCase().includes(actor))
      .filter((e) => !q.get('event') || e.event === q.get('event'))
      .filter((e) => !q.get('from') || e.ts >= (q.get('from') as string))
      .filter((e) => !q.get('to') || e.ts <= (q.get('to') as string))
      .sort((a, b) => b.ts.localeCompare(a.ts));
    return HttpResponse.json({
      items: rows.slice(offset, offset + limit),
      next_cursor: offset + limit < rows.length ? String(offset + limit) : null,
    });
  }),

  http.get(`${API}/runs`, ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams;
    const status = q.get('status');
    const matter = q.get('matter_ref')?.toLowerCase();
    const from = q.get('from');
    const to = q.get('to');
    const limit = Number(q.get('limit') ?? 20);
    const offset = Number(q.get('cursor') ?? 0);

    const rows = runStore
      .all()
      .filter((r) => !status || r.status === status)
      .filter((r) => !matter || (r.matter_ref ?? '').toLowerCase().includes(matter))
      .filter((r) => !from || r.created_at >= from)
      .filter((r) => !to || r.created_at <= to)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const items = rows.slice(offset, offset + limit);
    const next = offset + limit < rows.length ? String(offset + limit) : null;
    return HttpResponse.json({ items, next_cursor: next });
  }),

  http.get(`${API}/cases`, ({ request }) => {
    const q = new URL(request.url).searchParams;
    const limit = Number(q.get('limit') ?? 20);
    const offset = Number(q.get('cursor') ?? 0);
    const rows = searchCases({
      query: q.get('query') ?? '',
      court: q.get('court') ?? '',
      yearFrom: q.get('year_from') ? Number(q.get('year_from')) : null,
      yearTo: q.get('year_to') ? Number(q.get('year_to')) : null,
    });
    return HttpResponse.json({
      items: rows.slice(offset, offset + limit),
      next_cursor: offset + limit < rows.length ? String(offset + limit) : null,
    });
  }),

  http.get(`${API}/runs/:id`, ({ params }) => {
    const run = runStore.get(String(params['id']));
    return run ? HttpResponse.json(run) : notFound(String(params['id']));
  }),

  http.post(`${API}/runs/:id/outbound`, async ({ params, request }) => {
    const id = String(params['id']);
    const run = runStore.get(id);
    if (!run) return notFound(id);
    if (run.status !== 'awaiting_outbound_approval') return wrongState(run);

    const body = (await request.json()) as {
      decision: 'send' | 'edit' | 'cancel';
      revised_question?: string;
    };
    switch (body.decision) {
      case 'send': {
        const sent = runStore.put({ ...run, status: 'running', updated_at: now() });
        startSim(id);
        return HttpResponse.json(sent);
      }
      case 'cancel':
        return HttpResponse.json(runStore.put({ ...run, status: 'cancelled', updated_at: now() }));
      case 'edit': {
        if (!body.revised_question?.trim()) {
          return problem(422, 'run.invalid_question', 'Question is required', `${API}/runs/${id}`);
        }
        const { redacted, redactions } = redact(body.revised_question);
        const sim = getSim(id);
        if (sim) sim.scenario = scenarioFrom(body.revised_question);
        return HttpResponse.json(
          runStore.put({ ...run, redacted_question: redacted, redactions, updated_at: now() }),
        );
      }
    }
  }),
  http.get(`${API}/runs/:id/note`, ({ params, request }) => {
    const id = String(params['id']);
    const run = runStore.get(id);
    if (!run) return notFound(id);
    if (run.status !== 'completed' || !run.note) return wrongState(run);
    if (new URL(request.url).searchParams.get('format') === 'docx') {
      // Not a real document: just the zip signature, enough to exercise the download path.
      return new HttpResponse(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': 'attachment; filename="research-note.docx"',
        },
      });
    }
    return HttpResponse.json(run.note);
  }),

  http.get(`${API}/runs/:id/events`, ({ params, request }) =>
    eventStream(String(params['id']), request.headers.get('Last-Event-ID'), request.signal),
  ),

  http.post(`${API}/runs/:id/cancel`, ({ params }) => {
    const id = String(params['id']);
    const run = runStore.get(id);
    if (!run) return notFound(id);
    if (run.status !== 'running' && run.status !== 'awaiting_authority_approval') {
      return wrongState(run);
    }
    cancelSim(id);
    return HttpResponse.json(runStore.get(id));
  }),

  http.post(`${API}/runs/:id/authorities/batch`, async ({ params, request }) => {
    const id = String(params['id']);
    const run = runStore.get(id);
    const sim = getSim(id);
    if (!run || !sim) return notFound(id);
    const key = request.headers.get('Idempotency-Key');
    const replay = key ? sim.idempotent.get(key) : undefined;
    if (replay) return HttpResponse.json(replay);

    const body = (await request.json()) as {
      decisions: Array<{ approval_id: string; decision: 'approve' | 'deny' }>;
    };
    for (const d of body.decisions) {
      const rejected = checkPending(id, d.approval_id);
      if (rejected) return rejected;
    }
    for (const d of body.decisions) resolveApproval(id, d.approval_id, d.decision);
    const result = runStore.get(id) as Run;
    if (key) sim.idempotent.set(key, result);
    return HttpResponse.json(result);
  }),

  http.post(`${API}/runs/:id/authorities/:approvalId`, async ({ params, request }) => {
    const id = String(params['id']);
    const approvalId = String(params['approvalId']);
    const run = runStore.get(id);
    const sim = getSim(id);
    if (!run || !sim) return notFound(id);
    const key = request.headers.get('Idempotency-Key');
    const replay = key ? sim.idempotent.get(key) : undefined;
    if (replay) return HttpResponse.json(replay);

    const body = (await request.json()) as { decision: 'approve' | 'deny'; note?: string };
    const rejected = checkPending(id, approvalId);
    if (rejected) return rejected;
    resolveApproval(id, approvalId, body.decision);
    const result = runStore.get(id) as Run;
    if (key) sim.idempotent.set(key, result);
    return HttpResponse.json(result);
  }),

  http.get(`${API}/cases/:citation`, ({ params }) => {
    const citation = decodeCitation(String(params['citation']));
    const found = CASES[citation];
    return found
      ? HttpResponse.json(found)
      : problem(404, 'case.not_found', 'Case not found', `${API}/cases`);
  }),

  http.get(`${API}/cases/:citation/context`, ({ params, request }) => {
    const citation = decodeCitation(String(params['citation']));
    const quote = new URL(request.url).searchParams.get('quote') ?? '';
    const context = contextFor(citation, quote);
    return context
      ? HttpResponse.json(context)
      : problem(404, 'case.quote_not_found', 'Passage not found in judgment', `${API}/cases`);
  }),
];
