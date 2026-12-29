import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/api/client';
import type { Run } from '../types';

export const runKey = (id: string) => ['run', id] as const;

export function useRun(id: string) {
  return useQuery({
    queryKey: runKey(id),
    queryFn: () => unwrap(api.GET('/runs/{id}', { params: { path: { id } } })),
  });
}

/** Creates the run. This only produces the redacted preview; nothing goes to the AI yet. */
export function useCreateRun() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { question: string; matter_ref?: string }) =>
      unwrap(api.POST('/runs', { body: input })),
    onSuccess: (run: Run) => client.setQueryData(runKey(run.id), run),
  });
}

export type OutboundDecision =
  { decision: 'send' } | { decision: 'cancel' } | { decision: 'edit'; revised_question: string };

/** The cache is updated only from the server's response, never optimistically. */
export function useDecideOutbound(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: OutboundDecision) =>
      unwrap(api.POST('/runs/{id}/outbound', { params: { path: { id } }, body })),
    onSuccess: (run: Run) => client.setQueryData(runKey(id), run),
  });
}

/** Stops a running or awaiting-approval run. Status comes from the server's response. */
export function useCancelRun(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/runs/{id}/cancel', { params: { path: { id } } })),
    onSuccess: (run: Run) => client.setQueryData(runKey(id), run),
    onError: () => client.invalidateQueries({ queryKey: runKey(id) }),
  });
}
