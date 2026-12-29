import type { Run } from '@/features/runs/types';
import { runStore } from '@/mocks/runStore';

/** Synthetic run for tests. `minutesAgo` keeps ordering deterministic. */
export function makeRun(overrides: Partial<Run> & { minutesAgo?: number } = {}): Run {
  const { minutesAgo = 0, ...rest } = overrides;
  const created = new Date(Date.UTC(2026, 0, 15, 12, 0) - minutesAgo * 60_000).toISOString();
  const run: Run = {
    id: crypto.randomUUID(),
    status: 'completed',
    matter_ref: null,
    redacted_question: 'Synthetic question about a tenancy.',
    redactions: [],
    pending_approvals: [],
    note: null,
    failure_reason: null,
    created_at: created,
    updated_at: created,
    expires_at: null,
    ...rest,
  };
  return runStore.put(run);
}
