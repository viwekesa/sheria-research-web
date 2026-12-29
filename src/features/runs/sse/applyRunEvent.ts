import type { RunEvent } from '../events';
import type { Run } from '../types';

function earliestExpiry(run: Run): string | null {
  const times = run.pending_approvals.map((a) => a.expires_at).sort();
  return times[0] ?? null;
}

/** Pure patch of the cached run from a stream event. The server remains the source of truth. */
export function applyRunEvent(run: Run, event: RunEvent): Run {
  switch (event.type) {
    case 'run.status':
      return { ...run, status: event.data.status };
    case 'approval.requested': {
      if (run.pending_approvals.some((a) => a.id === event.data.id)) return run;
      const next = { ...run, pending_approvals: [...run.pending_approvals, event.data] };
      return { ...next, expires_at: earliestExpiry(next) };
    }
    case 'approval.resolved': {
      const next = {
        ...run,
        pending_approvals: run.pending_approvals.filter((a) => a.id !== event.data.approval_id),
      };
      return { ...next, expires_at: earliestExpiry(next) };
    }
    case 'run.failed':
      return { ...run, status: 'failed', failure_reason: event.data.reason };
    case 'run.progress':
    case 'run.completed':
      return run; // progress is shown in the feed; completion is reconciled by a refetch
  }
}
