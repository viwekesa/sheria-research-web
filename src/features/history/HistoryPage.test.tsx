import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setToken } from '@/auth/token';
import { API } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { makeRun } from '@/test/factories';
import { renderApp } from '@/test/renderWithProviders';

function open() {
  setToken('dev.advocate');
  renderApp('/history');
  return userEvent.setup();
}

const rows = () =>
  within(screen.getByRole('table', { name: /past research runs/i }))
    .getAllByRole('row')
    .slice(1);

describe('History', () => {
  it('lists runs newest first, with a status chip (text + icon) and a link to each run', async () => {
    const older = makeRun({
      minutesAgo: 60,
      status: 'failed',
      redacted_question: 'Older question',
      matter_ref: 'MAT-1',
    });
    makeRun({ minutesAgo: 5, status: 'completed', redacted_question: 'Newer question' });
    open();

    await screen.findByText('Newer question');
    const r = rows();
    expect(r).toHaveLength(2);
    expect(within(r[0] as HTMLElement).getByText('Newer question')).toBeInTheDocument();
    expect(within(r[0] as HTMLElement).getByText('Completed')).toBeInTheDocument();
    expect(within(r[1] as HTMLElement).getByText('Failed')).toBeInTheDocument();
    expect(within(r[1] as HTMLElement).getByText('MAT-1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Older question' })).toHaveAttribute(
      'href',
      `/runs/${older.id}`,
    );
  });

  it('shows an empty state when there are no runs', async () => {
    open();
    expect(await screen.findByText('No research runs yet')).toBeInTheDocument();
  });

  it('filters by status', async () => {
    makeRun({ status: 'completed', redacted_question: 'Done one' });
    makeRun({ status: 'failed', redacted_question: 'Broken one' });
    const user = open();
    await screen.findByText('Done one');

    await user.click(screen.getByRole('combobox', { name: /status/i }));
    await user.click(screen.getByRole('option', { name: 'Failed' }));
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(await screen.findByText('Broken one')).toBeInTheDocument();
    expect(screen.queryByText('Done one')).not.toBeInTheDocument();
  });

  it('filters by matter reference and can clear the filters', async () => {
    makeRun({ matter_ref: 'MAT-2026-001', redacted_question: 'Alpha' });
    makeRun({ matter_ref: 'MAT-2026-014', redacted_question: 'Beta' });
    const user = open();
    await screen.findByText('Alpha');

    await user.type(screen.getByLabelText(/matter reference/i), '014');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));
    expect(await screen.findByText('Beta')).toBeInTheDocument();
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(await screen.findByText('Alpha')).toBeInTheDocument();
  });

  it('explains when filters match nothing', async () => {
    makeRun({ redacted_question: 'Something' });
    const user = open();
    await screen.findByText('Something');
    await user.type(screen.getByLabelText(/matter reference/i), 'NOPE');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));
    expect(await screen.findByText('No runs match these filters')).toBeInTheDocument();
  });

  it('sends the date range as ISO timestamps', async () => {
    const seen: URL[] = [];
    server.use(
      http.get(`${API}/runs`, ({ request }) => {
        seen.push(new URL(request.url));
      }),
    );
    const user = open();
    await screen.findByText('No research runs yet');
    await user.type(screen.getByLabelText('From'), '2026-01-10');
    await user.type(screen.getByLabelText('To'), '2026-01-12');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await screen.findByText('No runs match these filters');
    const last = seen.at(-1);
    expect(last?.searchParams.get('from')).toMatch(/^2026-01-\d\dT.*Z$/);
    expect(last?.searchParams.get('to')).toMatch(/^2026-01-\d\dT.*Z$/);
    expect(
      new Date(last?.searchParams.get('to') ?? '') > new Date(last?.searchParams.get('from') ?? ''),
    ).toBe(true);
  });

  it('blocks an inverted date range', async () => {
    const user = open();
    await screen.findByText('No research runs yet');
    await user.type(screen.getByLabelText('From'), '2026-02-10');
    await user.type(screen.getByLabelText('To'), '2026-02-01');
    expect(screen.getByRole('button', { name: /apply filters/i })).toBeDisabled();
    expect(screen.getByText(/must not be before/i)).toBeInTheDocument();
  });

  it('pages with Load more', async () => {
    for (let i = 0; i < 25; i += 1) makeRun({ minutesAgo: i, redacted_question: `Question ${i}` });
    const user = open();
    await screen.findByText('Question 0');
    expect(rows()).toHaveLength(20);

    await user.click(screen.getByRole('button', { name: /load more/i }));
    await screen.findByText('Question 24');
    expect(rows()).toHaveLength(25);
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
  });

  it('shows problem+json errors', async () => {
    server.use(
      http.get(`${API}/runs`, () =>
        HttpResponse.json(
          { type: 'server.error', title: 'History is unavailable', status: 500 },
          { status: 500, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    open();
    expect(await screen.findByText('History is unavailable')).toBeInTheDocument();
  });
});
