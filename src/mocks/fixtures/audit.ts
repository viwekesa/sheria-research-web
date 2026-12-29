import type { components } from '@/api/generated/schema';

type AuditEvent = components['schemas']['AuditEvent'];

// SYNTHETIC audit trail: 5 runs, newest event last in the array, 45 events in total.
const RUN_IDS = [
  '0a1b2c3d-0000-4000-8000-000000000001',
  '0a1b2c3d-0000-4000-8000-000000000002',
  '0a1b2c3d-0000-4000-8000-000000000003',
  '0a1b2c3d-0000-4000-8000-000000000004',
  '0a1b2c3d-0000-4000-8000-000000000005',
] as const;

const STEPS: Array<[event: string, actor: string, detail: string]> = [
  ['run.created', 'Amani Test', 'Redactions: KRA_PIN 1, EMAIL 1'],
  ['outbound.sent', 'Amani Test', 'Preview approved without edits'],
  ['authority.approved', 'Amani Test', '[2021] KECA 100 (KLR) approved with a note'],
  ['authority.denied', 'Amani Test', '[2019] KEHC 2010 (KLR) denied'],
  ['run.completed', 'system', 'Note produced; 1 verified, 1 partial, 1 unverified'],
  ['note.exported', 'Amani Test', 'Word export downloaded'],
  ['authority.expired', 'system', 'Approval not decided in time; treated as denied'],
  ['run.cancelled', 'Amani Test', 'Cancelled while running'],
  ['corpus.uploaded', 'Zuri Admin', '3 files: 2 ingested, 1 duplicate'],
];

export const AUDIT_EVENTS: AuditEvent[] = Array.from({ length: 45 }, (_, i) => {
  const [event, actor, detail] = STEPS[i % STEPS.length] as (typeof STEPS)[number];
  return {
    id: `evt-${String(i + 1).padStart(3, '0')}`,
    ts: new Date(Date.UTC(2026, 0, 10, 8, 0, 0) + i * 47 * 60_000).toISOString(),
    actor,
    run_id: event === 'corpus.uploaded' ? null : (RUN_IDS[i % RUN_IDS.length] as string),
    event,
    detail,
  };
});

export const AUDIT_RUN_ID = RUN_IDS[0];
