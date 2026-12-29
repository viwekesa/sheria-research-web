import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { Providers } from '@/app/Providers';
import { createQueryClient } from '@/app/queryClient';
import { STANDING_DISCLAIMER } from '@/components/DisclaimerBanner';
import { NOTE } from '@/mocks/fixtures/note';
import { API } from '@/mocks/handlers';
import { runStore } from '@/mocks/runStore';
import { server } from '@/mocks/server';
import { setToken } from '@/auth/token';
import type { Run, ResearchNote } from '../types';
import { ResearchNoteView } from './ResearchNoteView';

const RUN: Run = {
  id: '11111111-1111-4111-8111-111111111111',
  status: 'completed',
  matter_ref: null,
  redacted_question: 'Does accepting rent after notice waive the breach?',
  redactions: [],
  pending_approvals: [],
  note: NOTE,
  failure_reason: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  expires_at: null,
};

function renderNote(note: ResearchNote = NOTE) {
  setToken('dev.advocate');
  runStore.put({ ...RUN, note });
  return render(
    <Providers client={createQueryClient()}>
      <MemoryRouter>
        <ResearchNoteView run={{ ...RUN, note }} note={note} />
      </MemoryRouter>
    </Providers>,
  );
}

describe('Checkpoint 3: research note', () => {
  it('always shows the standing disclaimer, even if the server sends nothing', () => {
    renderNote({ ...NOTE, disclaimer: '' });
    expect(screen.getByRole('note')).toHaveTextContent(STANDING_DISCLAIMER);
  });

  it('shows a different server disclaimer in addition to the standing one', () => {
    renderNote({ ...NOTE, disclaimer: 'Firm policy: partner review required.' });
    const banner = screen.getByRole('note');
    expect(banner).toHaveTextContent(STANDING_DISCLAIMER);
    expect(banner).toHaveTextContent('Firm policy: partner review required.');
  });

  it('keeps the banner sticky', () => {
    renderNote();
    expect(screen.getByRole('note')).toHaveStyle({ position: 'sticky' });
  });

  it('summarises the audit and warns prominently about UNVERIFIED citations', () => {
    renderNote();
    const audit = screen.getByRole('region', { name: 'Citation audit' });
    expect(within(audit).getByText('1 citation could not be verified')).toBeInTheDocument();
    expect(within(audit).getByText(/do not rely on it/i)).toBeInTheDocument();
    for (const status of ['VERIFIED', 'PARTIAL', 'UNVERIFIED']) {
      expect(within(audit).getAllByText(status).length).toBeGreaterThanOrEqual(2); // summary + list
    }
  });

  it('badges citations in the note body and the authority list', () => {
    const { container } = renderNote();
    const body = [...container.querySelectorAll('[data-status]')].map((n) =>
      n.getAttribute('data-status'),
    );
    expect(body.filter((s) => s === 'UNVERIFIED').length).toBeGreaterThanOrEqual(2);
    const authorities = screen.getByRole('region', { name: 'Authorities relied on' });
    expect(authorities.querySelector('[data-status="VERIFIED"]')).not.toBeNull();
    expect(authorities.querySelector('[data-status="PARTIAL"]')).not.toBeNull();
  });

  it('treats a citation in the text that the audit missed as UNVERIFIED', () => {
    const note: ResearchNote = {
      ...NOTE,
      markdown: 'Relies on [2012] KECA 55 (KLR).',
      citation_audit: [{ citation: '[2021] KECA 100 (KLR)', status: 'VERIFIED' }],
    };
    const { container } = renderNote(note);
    const inText = container.querySelector('p [data-status]');
    expect(inText).toHaveAttribute('data-status', 'UNVERIFIED');
  });

  it('warns when the server returns no audit at all', () => {
    renderNote({ ...NOTE, citation_audit: [] });
    expect(screen.getByText(/no citation audit/i)).toBeInTheDocument();
  });

  it('exports to Word from the server and downloads the file', async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${API}/runs/:id/note`, ({ request }) => {
        urls.push(request.url);
      }),
    );
    const created = vi.fn(() => 'blob:test');
    const revoked = vi.fn();
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked });
    const clicks: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicks.push(this.download);
    });

    renderNote();
    await userEvent.setup().click(screen.getByRole('button', { name: /export to word/i }));

    await waitFor(() => expect(clicks).toEqual(['research-note.docx']));
    expect(urls[0]).toContain('format=docx');
    expect(created).toHaveBeenCalledOnce();
    click.mockRestore();
  });

  it('shows the server error if the export fails', async () => {
    server.use(
      http.get(`${API}/runs/:id/note`, () =>
        HttpResponse.json(
          { type: 'note.export_failed', title: 'Export failed', status: 500 },
          { status: 500, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    renderNote();
    await userEvent.setup().click(screen.getByRole('button', { name: /export to word/i }));
    expect(await screen.findByText('Export failed')).toBeInTheDocument();
  });

  it('shows the question as it was sent (redacted form only)', () => {
    renderNote();
    expect(screen.getByText('Question as it was sent')).toBeInTheDocument();
  });
});
