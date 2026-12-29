import { http, HttpResponse } from 'msw';
import type { components } from '@/api/generated/schema';

type Me = components['schemas']['Me'];

// Synthetic data only (CLAUDE.md rule 7).
const FIRM = { id: 'firm-0001', name: 'Example & Partners LLP' };

const USERS: Record<Me['role'], Me> = {
  advocate: { id: 'user-adv', name: 'Amani Test', role: 'advocate', firm: FIRM },
  admin: { id: 'user-adm', name: 'Zuri Admin', role: 'admin', firm: FIRM },
  compliance: { id: 'user-cmp', name: 'Tendai Compliance', role: 'compliance', firm: FIRM },
};

export const API = '/api/v1';

function roleFromAuth(header: string | null): Me['role'] | null {
  const match = /^Bearer dev\.(advocate|admin|compliance)$/.exec(header ?? '');
  return (match?.[1] as Me['role'] | undefined) ?? null;
}

export const handlers = [
  http.get(`${API}/health`, () => HttpResponse.json({ status: 'ok' })),

  http.get(`${API}/me`, ({ request }) => {
    const role = roleFromAuth(request.headers.get('Authorization'));
    if (!role) {
      return HttpResponse.json(
        { type: 'auth.unauthorized', title: 'Unauthorized', status: 401, instance: `${API}/me` },
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }
    return HttpResponse.json(USERS[role]);
  }),
];
