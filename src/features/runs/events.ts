import type { components } from '@/api/generated/schema';
import type { RunStatus } from './types';

export type Approval = components['schemas']['Approval'];
export type ApprovalDecision = 'approve' | 'deny' | 'expired';

/** SSE is not expressible in OpenAPI, so the event union lives here (see docs/API_CONTRACT.md). */
export type RunEvent =
  | { type: 'run.status'; data: { status: RunStatus } }
  | { type: 'run.progress'; data: { message: string } }
  | { type: 'approval.requested'; data: Approval }
  | { type: 'approval.resolved'; data: { approval_id: string; decision: ApprovalDecision } }
  | { type: 'run.completed'; data: { run_id: string } }
  | { type: 'run.failed'; data: { reason: string } };

const STATUSES: readonly string[] = [
  'awaiting_outbound_approval',
  'running',
  'awaiting_authority_approval',
  'completed',
  'cancelled',
  'failed',
  'expired',
];

export const TERMINAL_STATUSES: readonly RunStatus[] = [
  'completed',
  'cancelled',
  'failed',
  'expired',
];

export function isTerminal(status: RunStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/**
 * Parses one SSE message into a typed event. Unknown event names and malformed payloads return
 * null (tolerated, ignored). Payloads are never logged: they can contain judgment text.
 */
export function parseRunEvent(name: string, raw: string): RunEvent | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;

  switch (name) {
    case 'run.status':
      return typeof data['status'] === 'string' && STATUSES.includes(data['status'])
        ? { type: name, data: { status: data['status'] as RunStatus } }
        : null;
    case 'run.progress':
      return typeof data['message'] === 'string'
        ? { type: name, data: { message: data['message'] } }
        : null;
    case 'approval.requested':
      return typeof data['id'] === 'string' &&
        isRecord(data['case']) &&
        typeof data['expires_at'] === 'string'
        ? { type: name, data: data as unknown as Approval }
        : null;
    case 'approval.resolved': {
      const d = data['decision'];
      return typeof data['approval_id'] === 'string' &&
        (d === 'approve' || d === 'deny' || d === 'expired')
        ? { type: name, data: { approval_id: data['approval_id'], decision: d } }
        : null;
    }
    case 'run.completed':
      return typeof data['run_id'] === 'string'
        ? { type: name, data: { run_id: data['run_id'] } }
        : null;
    case 'run.failed':
      return typeof data['reason'] === 'string'
        ? { type: name, data: { reason: data['reason'] } }
        : null;
    default:
      return null;
  }
}
