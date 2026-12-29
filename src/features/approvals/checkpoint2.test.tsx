import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { setToken } from '@/auth/token';
import { QUOTE_A, QUOTE_B } from '@/mocks/fixtures/cases';
import { API } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderApp } from '@/test/renderWithProviders';

// Synthetic data only.
async function startRun(question = 'Does accepting rent after notice waive the breach?') {
  const user = userEvent.setup();
  setToken('dev.advocate');
  renderApp('/');
  await user.type(await screen.findByLabelText(/research question/i), question);
  await user.click(screen.getByRole('button', { name: /review before sending/i }));
  await user.click(await screen.findByRole('button', { name: /send to research agent/i }));
  return user;
}

const cardA = () => screen.findByRole('region', { name: 'Mwangi Test v Njeri Example' });
const cardB = () => screen.findByRole('region', { name: 'Otieno Sample v Kamau Demo Ltd' });

/** Records authority decisions (body + Idempotency-Key), then falls through to the mock. */
function recordDecisions() {
  const calls: Array<{ body: Record<string, unknown>; key: string | null }> = [];
  server.use(
    http.post(`${API}/runs/:id/authorities/:approvalId`, async ({ request }) => {
      calls.push({
        body: (await request.clone().json()) as Record<string, unknown>,
        key: request.headers.get('Idempotency-Key'),
      });
    }),
  );
  return calls;
}

describe('Run progress', () => {
  it('streams progress updates into the feed', async () => {
    await startRun();
    expect(await screen.findByText('Searching the corpus')).toBeInTheDocument();
    expect(await screen.findByText('Reading [2021] KECA 100 (KLR)')).toBeInTheDocument();
    expect(await screen.findByText(/needs your approval: \[2021\] KECA 100/i)).toBeInTheDocument();
    expect(screen.getByRole('log', { name: /progress updates/i })).toBeInTheDocument();
  });

  it('recovers when the first stream attempt fails (reconnect with backoff)', async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/runs/:id/events`, () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { type: 'server.unavailable', title: 'Unavailable', status: 503 },
            { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return undefined; // fall through to the mock stream
      }),
    );
    await startRun();
    expect(
      await screen.findByText('Searching the corpus', {}, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  it('shows the failure reason from the server', async () => {
    await startRun('Question about arrears #failed');
    expect(await screen.findByText(/the run failed/i)).toBeInTheDocument();
    expect(screen.getByText(/search service was unavailable/i)).toBeInTheDocument();
  });

  it('can be cancelled, and shows the status the server returns', async () => {
    const user = await startRun();
    await user.click(await screen.findByRole('button', { name: /cancel run/i }));
    expect(await screen.findByText(/run was cancelled/i)).toBeInTheDocument();
  });
});

describe('Checkpoint 2: authority approval', () => {
  it('shows proposition, court, weight and the quote highlighted in context', async () => {
    await startRun();
    const a = within(await cardA());
    const b = within(await cardB());

    expect(a.getByText(/acceptance of rent after notice/i)).toBeInTheDocument();
    expect(a.getByText('Court of Appeal')).toBeInTheDocument();
    expect(a.getByText('Binding')).toBeInTheDocument();
    expect(b.getByText('High Court')).toBeInTheDocument();
    expect(b.getByText('Persuasive')).toBeInTheDocument();

    // The passage is a <mark> inside surrounding judgment text, not shown on its own.
    await waitFor(() =>
      expect(
        within(screen.getByRole('region', { name: /Mwangi/ })).getByText(QUOTE_A, {
          selector: 'mark',
        }),
      ).toBeInTheDocument(),
    );
    expect(await b.findByText(QUOTE_B, { selector: 'mark' })).toBeInTheDocument();
    expect(await a.findByText(/On waiver, we hold as follows/)).toBeInTheDocument();
    expect(a.getByText(/expires in/i)).toBeInTheDocument();
    expect(a.getByLabelText(/note/i)).toBeInTheDocument();
    expect(
      screen.getByText(/needs your approval/i, { selector: '.MuiChip-label' }),
    ).toBeInTheDocument();
  });

  it('gives Approve and Deny equal prominence and focuses neither', async () => {
    await startRun();
    const a = within(await cardA());
    const approve = a.getByRole('button', { name: /approve authority/i });
    const deny = a.getByRole('button', { name: /deny authority/i });

    for (const cls of ['MuiButton-contained', 'MuiButton-sizeLarge']) {
      expect(approve).toHaveClass(cls);
      expect(deny).toHaveClass(cls);
    }
    expect(document.activeElement).not.toBe(approve);
    expect(document.activeElement).not.toBe(deny);
    expect(document.activeElement?.tagName).not.toBe('BUTTON');
  });

  it('never decides on Enter', async () => {
    const calls = recordDecisions();
    const user = await startRun();
    const a = within(await cardA());
    await user.type(a.getByLabelText(/note/i), 'Looks right{Enter}{Enter}');
    await user.keyboard('{Enter}');
    expect(calls).toEqual([]);
  });

  it('records each decision with its note, and resumes only when all are decided', async () => {
    const calls = recordDecisions();
    const user = await startRun();
    const a = within(await cardA());
    const b = within(await cardB());

    await user.type(a.getByLabelText(/note/i), 'Checked against the report.');
    await user.click(a.getByRole('button', { name: /approve authority/i }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /Mwangi/ })).not.toBeInTheDocument(),
    );

    // One decision in: the run is still waiting on the other authority.
    expect(screen.queryByRole('heading', { name: 'Research note' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Otieno/ })).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();

    await user.click(b.getByRole('button', { name: /deny authority/i }));
    expect(
      await screen.findByRole('heading', { name: 'Research note' }, { timeout: 3000 }),
    ).toBeInTheDocument();

    expect(calls.map((c) => c.body)).toEqual([
      { decision: 'approve', note: 'Checked against the report.' },
      { decision: 'deny' },
    ]);
    expect(calls.every((c) => c.key)).toBe(true);
    expect(new Set(calls.map((c) => c.key)).size).toBe(2);
  });

  it('does not assume success: the card stays, disabled, until the server answers', async () => {
    server.use(
      http.post(`${API}/runs/:id/authorities/:approvalId`, async () => {
        await delay(300);
        return undefined;
      }),
    );
    const user = await startRun();
    const a = within(await cardA());
    await user.click(a.getByRole('button', { name: /approve authority/i }));

    expect(a.getByRole('button', { name: /approve authority/i })).toBeDisabled();
    expect(a.getByRole('button', { name: /deny authority/i })).toBeDisabled();
    expect(screen.getByRole('region', { name: /Mwangi/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /Mwangi/ })).not.toBeInTheDocument(),
    );
  });

  it('reuses the idempotency key when retrying the same decision', async () => {
    const keys: Array<string | null> = [];
    let first = true;
    server.use(
      http.post(`${API}/runs/:id/authorities/:approvalId`, ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        if (first) {
          first = false;
          return HttpResponse.json(
            { type: 'server.error', title: 'Temporary problem', status: 500 },
            { status: 500, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return undefined;
      }),
    );
    const user = await startRun();
    const a = within(await cardA());
    await user.click(a.getByRole('button', { name: /approve authority/i }));
    expect(await screen.findByText(/temporary problem/i)).toBeInTheDocument();
    await user.click(a.getByRole('button', { name: /approve authority/i }));
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it('shows the server error when the approval has expired, and keeps showing the card', async () => {
    server.use(
      http.post(`${API}/runs/:id/authorities/:approvalId`, () =>
        HttpResponse.json(
          {
            type: 'approval.expired',
            title: 'This approval expired',
            status: 409,
            detail: 'It was treated as denied.',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = await startRun();
    const a = within(await cardA());
    await user.click(a.getByRole('button', { name: /approve authority/i }));
    expect(await screen.findByText('This approval expired')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Mwangi/ })).toBeInTheDocument();
  });

  it('falls back to the bare quote, with a warning, if context cannot be loaded', async () => {
    server.use(
      http.get(`${API}/cases/:citation/context`, () =>
        HttpResponse.json(
          { type: 'case.quote_not_found', title: 'Passage not found', status: 404 },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    await startRun();
    const a = within(await cardA());
    expect(await a.findByText(/surrounding text couldn't be loaded/i)).toBeInTheDocument();
    expect(a.getByText(QUOTE_A, { selector: 'mark' })).toBeInTheDocument();
  });

  it('treats undecided authorities as denied when they expire, per the server', async () => {
    await startRun('Question about arrears #expiry');
    await cardA();
    expect(
      await screen.findByText(/approval timed out/i, {}, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/expired, treated as denied/i)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /approve authority/i })).not.toBeInTheDocument();
  });
});
