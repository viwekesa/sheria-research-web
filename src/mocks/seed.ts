import type { Run } from '@/features/runs/types';
import { runStore } from './runStore';

// Synthetic history for the dev browser only (never loaded in tests).
const QUESTIONS = [
  'Does acceptance of rent after notice waive the breach of a tenancy?',
  'What is the standard of proof for fraud in a land title dispute?',
  'Is an employer required to hold a hearing before dismissing for poor performance?',
  'When does a periodic tenancy arise after a fixed term expires?',
  'What damages are available for negligent misstatement?',
];
const STATUSES: Run['status'][] = [
  'completed',
  'completed',
  'cancelled',
  'failed',
  'expired',
  'awaiting_outbound_approval',
];

export function seedRuns(count = 26): void {
  for (let i = 0; i < count; i += 1) {
    const created = new Date(Date.now() - i * 36 * 3_600_000).toISOString();
    const status = STATUSES[i % STATUSES.length] as Run['status'];
    runStore.put({
      id: crypto.randomUUID(),
      status,
      matter_ref: i % 3 === 0 ? 'MAT-2026-001' : i % 3 === 1 ? 'MAT-2026-014' : null,
      redacted_question: QUESTIONS[i % QUESTIONS.length] as string,
      redactions: [],
      pending_approvals: [],
      note: null,
      failure_reason:
        status === 'failed' ? 'The search service was unavailable (synthetic failure).' : null,
      created_at: created,
      updated_at: created,
      expires_at: null,
    });
  }
}
