import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api, apiUrl, unwrap } from '@/api/client';
import { getToken } from '@/auth/token';
import { isTerminal, parseRunEvent, type Approval, type ApprovalDecision } from '../events';
import { runEventLoop, type Connection } from '../sse/eventLoop';
import { applyRunEvent } from '../sse/applyRunEvent';
import { fetchEventStream } from '../sse/fetchEventStream';
import type { SseMessage } from '../sse/parseSse';
import type { Run } from '../types';
import { runKey } from './useRun';

export interface ProgressLine {
  key: string;
  message: string;
}

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done);
  });
}

/**
 * Live view of a run: SSE (fetch-based, so the bearer token can be sent) with reconnect, then a
 * polling fallback. Events patch the TanStack Query cache; progress lines live in memory only.
 */
export function useRunEvents(runId: string, enabled: boolean) {
  const client = useQueryClient();
  const [progress, setProgress] = useState<ProgressLine[]>([]);
  const [connection, setConnection] = useState<Connection>('connecting');
  const [approvalsSeen, setApprovalsSeen] = useState<Record<string, Approval>>({});
  const [resolutions, setResolutions] = useState<Record<string, ApprovalDecision>>({});

  // These survive the StrictMode effect re-run and reconnects so events are never applied twice.
  const lastEventId = useRef<string | null>(null);
  const seenIds = useRef(new Set<string>());
  const finished = useRef(false);
  const lines = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const key = runKey(runId);
    const status = () => client.getQueryData<Run>(key)?.status;
    const addLine = (message: string) =>
      setProgress((prev) => [...prev, { key: `line-${lines.current++}`, message }]);
    const refetch = () => client.invalidateQueries({ queryKey: key });

    function handle(message: SseMessage) {
      if (message.id) {
        if (seenIds.current.has(message.id)) return;
        seenIds.current.add(message.id);
        lastEventId.current = message.id;
      }
      const event = parseRunEvent(message.event, message.data);
      if (!event) return;

      client.setQueryData<Run>(key, (run) => (run ? applyRunEvent(run, event) : run));

      switch (event.type) {
        case 'run.progress':
          addLine(event.data.message);
          break;
        case 'approval.requested': {
          const approval = event.data;
          setApprovalsSeen((prev) => ({ ...prev, [approval.id]: approval }));
          addLine(`Needs your approval: ${approval.case.citation}`);
          break;
        }
        case 'approval.resolved': {
          const { approval_id, decision } = event.data;
          setResolutions((prev) => ({ ...prev, [approval_id]: decision }));
          break;
        }
        case 'run.completed':
        case 'run.failed':
          finished.current = true;
          void refetch();
          break;
        case 'run.status':
          if (isTerminal(event.data.status)) {
            finished.current = true;
            void refetch();
          }
          break;
      }
    }

    void runEventLoop(
      {
        stream: ({ lastEventId: id, onOpen, signal }) =>
          fetchEventStream({
            url: apiUrl(`/runs/${runId}/events`),
            token: getToken(),
            lastEventId: id,
            signal,
            onOpen,
            onMessage: handle,
          }),
        poll: async () => {
          const run = await unwrap(api.GET('/runs/{id}', { params: { path: { id: runId } } }));
          client.setQueryData(key, run);
        },
        isTerminal: () =>
          finished.current || (status() !== undefined && isTerminal(status() as Run['status'])),
        getLastEventId: () => lastEventId.current,
        onConnection: (state) => {
          if (!controller.signal.aborted) setConnection(state);
        },
        sleep: abortableSleep,
        random: Math.random,
        isHidden: () => document.hidden,
      },
      controller.signal,
    );

    return () => controller.abort();
  }, [client, runId, enabled]);

  return { progress, connection, approvalsSeen, resolutions };
}
