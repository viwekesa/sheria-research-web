import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { api, newIdempotencyKey, unwrap } from '@/api/client';
import { runKey } from '@/features/runs/hooks/useRun';
import type { Run } from '@/features/runs/types';

export interface AuthorityDecisionInput {
  decision: 'approve' | 'deny';
  note: string;
}

/**
 * Decides one authority. The cache changes only from the server's response. The idempotency key
 * is reused when retrying the same decision, so a retry can never be recorded twice.
 */
export function useDecideAuthority(runId: string, approvalId: string) {
  const client = useQueryClient();
  const keys = useRef<Partial<Record<'approve' | 'deny', string>>>({});

  return useMutation({
    mutationFn: ({ decision, note }: AuthorityDecisionInput) => {
      const key = (keys.current[decision] ??= newIdempotencyKey());
      const trimmed = note.trim();
      return unwrap(
        api.POST('/runs/{id}/authorities/{approval_id}', {
          params: {
            path: { id: runId, approval_id: approvalId },
            header: { 'Idempotency-Key': key },
          },
          body: { decision, ...(trimmed ? { note: trimmed } : {}) },
        }),
      );
    },
    onSuccess: (run: Run) => {
      keys.current = {};
      client.setQueryData(runKey(runId), run);
    },
    // e.g. the approval expired meanwhile: resync with the server's view.
    onError: () => client.invalidateQueries({ queryKey: runKey(runId) }),
  });
}
