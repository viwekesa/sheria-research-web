import type { Approval } from '../events';
import type { Run } from '../types';
import { applyRunEvent } from './applyRunEvent';

const approval = (id: string, expires_at: string): Approval => ({
  id,
  kind: 'authority',
  case: {
    citation: '[2021] KECA 100 (KLR)',
    title: 'Test v Example',
    court: 'Court of Appeal',
    weight: 'Binding',
  },
  proposition: 'p',
  quoted_passage: 'q',
  relevance: 'r',
  expires_at,
});

const base: Run = {
  id: 'r1',
  status: 'running',
  matter_ref: null,
  redacted_question: 'q',
  redactions: [],
  pending_approvals: [],
  note: null,
  failure_reason: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  expires_at: null,
};

describe('applyRunEvent', () => {
  it('adds approvals once and tracks the earliest expiry', () => {
    let run = applyRunEvent(base, {
      type: 'approval.requested',
      data: approval('a', '2026-01-01T00:10:00Z'),
    });
    run = applyRunEvent(run, {
      type: 'approval.requested',
      data: approval('b', '2026-01-01T00:05:00Z'),
    });
    run = applyRunEvent(run, {
      type: 'approval.requested',
      data: approval('b', '2026-01-01T00:05:00Z'),
    });
    expect(run.pending_approvals.map((a) => a.id)).toEqual(['a', 'b']);
    expect(run.expires_at).toBe('2026-01-01T00:05:00Z');
  });

  it('removes resolved approvals and updates expiry', () => {
    let run = applyRunEvent(base, {
      type: 'approval.requested',
      data: approval('a', '2026-01-01T00:10:00Z'),
    });
    run = applyRunEvent(run, {
      type: 'approval.resolved',
      data: { approval_id: 'a', decision: 'expired' },
    });
    expect(run.pending_approvals).toEqual([]);
    expect(run.expires_at).toBeNull();
  });

  it('applies status and failure', () => {
    expect(
      applyRunEvent(base, { type: 'run.status', data: { status: 'awaiting_authority_approval' } })
        .status,
    ).toBe('awaiting_authority_approval');
    const failed = applyRunEvent(base, { type: 'run.failed', data: { reason: 'boom' } });
    expect(failed).toMatchObject({ status: 'failed', failure_reason: 'boom' });
  });

  it('leaves the run untouched for progress events', () => {
    expect(applyRunEvent(base, { type: 'run.progress', data: { message: 'x' } })).toBe(base);
  });
});
