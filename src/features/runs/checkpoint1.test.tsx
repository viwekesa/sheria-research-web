import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setToken } from '@/auth/token';
import { API } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderApp } from '@/test/renderWithProviders';

// Synthetic data only.
const QUESTION =
  'Is Wanjiru Test liable for rent arrears? Contact tenant@example.test, PIN A123456789Z, phone 0712345678.';

/** Records outbound decisions, then falls through to the default handler. */
function recordOutbound() {
  const bodies: Array<Record<string, unknown>> = [];
  server.use(
    http.post(`${API}/runs/:id/outbound`, async ({ request }) => {
      bodies.push((await request.clone().json()) as Record<string, unknown>);
    }),
  );
  return bodies;
}

async function reachPreview() {
  const user = userEvent.setup();
  setToken('dev.advocate');
  renderApp('/');
  await user.type(await screen.findByLabelText(/research question/i), QUESTION);
  await user.click(screen.getByRole('button', { name: /review before sending/i }));
  await screen.findByRole('heading', { name: /check what will be sent/i });
  return user;
}

describe('Checkpoint 1: outbound check', () => {
  it('requires a question before the preview can be requested', async () => {
    setToken('dev.advocate');
    renderApp('/');
    expect(await screen.findByRole('button', { name: /review before sending/i })).toBeDisabled();
  });

  it('shows the redacted preview with highlighted redactions but leaves names visible', async () => {
    await reachPreview();

    const marks = document.querySelectorAll('mark');
    expect([...marks].map((m) => m.textContent)).toEqual(['[EMAIL]', '[KRA_PIN]', '[PHONE]']);
    expect(screen.queryByText(/A123456789Z/)).not.toBeInTheDocument();
    // Names are not auto-detected: the name is still there, unhighlighted.
    expect(screen.getByText(/Wanjiru Test/)).toBeInTheDocument();
    expect(screen.getByText(/names are not detected automatically/i)).toBeInTheDocument();
    expect(screen.getByText('KRA PIN: 1')).toBeInTheDocument();
  });

  it('never submits on its own and does not focus an action button', async () => {
    const bodies = recordOutbound();
    await reachPreview();

    expect(bodies).toEqual([]);
    expect(document.activeElement?.tagName).not.toBe('BUTTON');
    expect(document.activeElement).toHaveTextContent(/check what will be sent/i);
  });

  it('sends only after an explicit click, then shows live progress', async () => {
    const bodies = recordOutbound();
    const user = await reachPreview();

    await user.click(screen.getByRole('button', { name: /send to research agent/i }));

    expect(await screen.findByRole('heading', { name: /research progress/i })).toBeInTheDocument();
    expect(bodies).toEqual([{ decision: 'send' }]);
  });

  it('edits the text, re-checks redactions and stays on the preview', async () => {
    const bodies = recordOutbound();
    const user = await reachPreview();

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const box = screen.getByLabelText(/revised question/i);
    expect((box as HTMLTextAreaElement).value).toContain('[KRA_PIN]');
    await user.clear(box);
    await user.type(box, 'Is the tenant liable for rent arrears? Call 0799999999.');
    await user.click(screen.getByRole('button', { name: /re-check redactions/i }));

    expect(await screen.findByText('Phone number: 1')).toBeInTheDocument();
    // After an edit, focus must not sit on a button that now reads "Send".
    expect(document.activeElement?.tagName).not.toBe('BUTTON');
    expect(screen.queryByText(/Wanjiru/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send to research agent/i })).toBeEnabled();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ decision: 'edit' });
  });

  it('cancels the run from the preview', async () => {
    const user = await reachPreview();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText(/run was cancelled/i)).toBeInTheDocument();
  });

  it('does not assume success: a failed send keeps the preview and shows the error', async () => {
    const user = await reachPreview();
    server.use(
      http.post(`${API}/runs/:id/outbound`, () =>
        HttpResponse.json(
          { type: 'run.invalid_state', title: 'Action not allowed in this state', status: 409 },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    await user.click(screen.getByRole('button', { name: /send to research agent/i }));

    expect(await screen.findByText(/not allowed in this state/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send to research agent/i })).toBeEnabled();
    expect(screen.queryByRole('heading', { name: /research progress/i })).not.toBeInTheDocument();
  });
});
