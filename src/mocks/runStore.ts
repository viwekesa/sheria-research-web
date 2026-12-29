import type { Run } from '@/features/runs/types';

/**
 * In-memory stand-in for server-owned run state. Like the real server it keeps only the
 * redacted question, never the raw text.
 */
const runs = new Map<string, Run>();

export const runStore = {
  get: (id: string) => runs.get(id),
  put: (run: Run) => {
    runs.set(run.id, run);
    return run;
  },
  all: () => [...runs.values()],
  reset: () => runs.clear(),
};
