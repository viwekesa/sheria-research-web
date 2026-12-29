import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setToken } from '@/auth/token';
import { NOTE } from '@/mocks/fixtures/note';
import { runStore } from '@/mocks/runStore';
import { renderApp } from '@/test/renderWithProviders';
import type { Run } from '../types';

async function finishRun() {
  const user = userEvent.setup();
  setToken('dev.advocate');
  renderApp('/');
  await user.type(
    await screen.findByLabelText(/research question/i),
    'Does accepting rent waive the breach?',
  );
  await user.click(screen.getByRole('button', { name: /review before sending/i }));
  await user.click(await screen.findByRole('button', { name: /send to research agent/i }));
  const cardA = within(await screen.findByRole('region', { name: 'Mwangi Test v Njeri Example' }));
  const cardB = within(
    await screen.findByRole('region', { name: 'Otieno Sample v Kamau Demo Ltd' }),
  );
  await user.click(cardA.getByRole('button', { name: /approve authority/i }));
  await user.click(cardB.getByRole('button', { name: /approve authority/i }));
  return user;
}

describe('run completion shows the audited note', () => {
  it('goes from approvals to the note with banner and all three badge states', async () => {
    await finishRun();
    expect(
      await screen.findByRole('heading', { name: 'Research note' }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Research aid, not legal advice. Verify authorities and check subsequent history.',
    );
    const audit = screen.getByRole('region', { name: 'Citation audit' });
    for (const s of ['VERIFIED', 'PARTIAL', 'UNVERIFIED']) {
      expect(within(audit).getAllByText(s).length).toBeGreaterThan(0);
    }
  });

  it('offers a reload when the run is completed but the note is missing', async () => {
    const run: Run = {
      id: '22222222-2222-4222-8222-222222222222',
      status: 'completed',
      matter_ref: null,
      redacted_question: 'q',
      redactions: [],
      pending_approvals: [],
      note: null,
      failure_reason: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      expires_at: null,
    };
    runStore.put(run);
    setToken('dev.advocate');
    renderApp(`/runs/${run.id}`);

    expect(await screen.findByText(/note isn't available yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Research note' })).not.toBeInTheDocument();

    runStore.put({ ...run, note: NOTE });
    await userEvent.setup().click(screen.getByRole('button', { name: /reload/i }));
    expect(await screen.findByRole('heading', { name: 'Research note' })).toBeInTheDocument();
  });
});
