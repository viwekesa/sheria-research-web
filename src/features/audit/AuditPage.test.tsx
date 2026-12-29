import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setToken } from '@/auth/token';
import { AUDIT_RUN_ID } from '@/mocks/fixtures/audit';
import { API } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderApp } from '@/test/renderWithProviders';
import { AuditPage } from './AuditPage';

function openAudit() {
  setToken('dev.compliance');
  renderApp('/audit');
  return userEvent.setup();
}

const rows = () =>
  within(screen.getByRole('table', { name: 'Audit events' }))
    .getAllByRole('row')
    .slice(1);

describe('Audit', () => {
  it('lists events newest first and pages with Load more', async () => {
    const user = openAudit();
    await screen.findByRole('table', { name: 'Audit events' });
    expect(rows()).toHaveLength(20);

    const times = rows().map(
      (r) => within(r).getByRole('time', { hidden: true }).getAttribute('datetime') ?? '',
    );
    expect([...times].sort().reverse()).toEqual(times);

    await user.click(screen.getByRole('button', { name: /load more/i }));
    await user.click(await screen.findByRole('button', { name: /load more/i }));
    await screen.findByText('evt-001', { exact: false }).catch(() => undefined);
    expect(rows()).toHaveLength(45);
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
  });

  it('filters by run ID', async () => {
    const user = openAudit();
    await screen.findByRole('table', { name: 'Audit events' });
    await user.type(screen.getByLabelText('Run ID'), AUDIT_RUN_ID);
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await screen.findByRole('button', { name: /clear filters/i });
    await screen.findAllByText(AUDIT_RUN_ID);
    const shown = rows().map((r) => within(r).getAllByRole('cell')[2]?.textContent);
    expect(shown.length).toBeGreaterThan(0);
    expect(new Set(shown)).toEqual(new Set([AUDIT_RUN_ID]));
  });

  it('rejects a malformed run ID before asking the server', async () => {
    const user = openAudit();
    await screen.findByRole('table', { name: 'Audit events' });
    await user.type(screen.getByLabelText('Run ID'), 'not-a-uuid');
    expect(screen.getByRole('button', { name: /apply filters/i })).toBeDisabled();
    expect(screen.getByText(/enter the full run id/i)).toBeInTheDocument();
  });

  it('filters by actor and event, and can clear', async () => {
    const user = openAudit();
    await screen.findByRole('table', { name: 'Audit events' });
    await user.type(screen.getByLabelText('Actor'), 'zuri');
    await user.type(screen.getByLabelText('Event'), 'corpus.uploaded');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await screen.findByRole('button', { name: /clear filters/i });
    await screen.findAllByText('corpus.uploaded');
    expect(rows().every((r) => within(r).getByText('Zuri Admin'))).toBe(true);

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(await screen.findAllByText('run.created')).not.toHaveLength(0);
  });

  it('sends the date range as ISO timestamps and explains an empty result', async () => {
    const seen: URL[] = [];
    server.use(
      http.get(`${API}/audit`, ({ request }) => {
        seen.push(new URL(request.url));
      }),
    );
    const user = openAudit();
    await screen.findByRole('table', { name: 'Audit events' });
    await user.type(screen.getByLabelText('From'), '2030-01-01');
    await user.type(screen.getByLabelText('To'), '2030-01-02');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(await screen.findByText('No events match these filters')).toBeInTheDocument();
    // Local-day boundaries, sent as UTC instants.
    const last = seen.at(-1);
    expect(new Date(last?.searchParams.get('from') ?? '').getTime()).toBe(
      new Date('2030-01-01T00:00:00').getTime(),
    );
    expect(new Date(last?.searchParams.get('to') ?? '').getTime()).toBe(
      new Date('2030-01-02T23:59:59.999').getTime(),
    );
  });

  it('blocks an inverted date range', async () => {
    const user = openAudit();
    await screen.findByRole('table', { name: 'Audit events' });
    await user.type(screen.getByLabelText('From'), '2026-03-10');
    await user.type(screen.getByLabelText('To'), '2026-03-01');
    expect(screen.getByRole('button', { name: /apply filters/i })).toBeDisabled();
  });

  it('shows problem+json errors', async () => {
    server.use(
      http.get(`${API}/audit`, () =>
        HttpResponse.json(
          { type: 'audit.down', title: 'Audit log unavailable', status: 503 },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    openAudit();
    expect(await screen.findByText('Audit log unavailable')).toBeInTheDocument();
  });
});

describe('role enforcement is the server’s job', () => {
  it('shows the server’s 403 if a non-compliance user reaches the page (UI guard bypassed)', async () => {
    setToken('dev.advocate');
    renderApp('/', [{ path: '/', element: <AuditPage /> }]);
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
  });

  it('keeps Admin and Audit pages behind the UI guard for the wrong role', async () => {
    setToken('dev.admin');
    renderApp('/audit');
    expect(await screen.findByText(/don't have access to this page/i)).toBeInTheDocument();
  });
});
