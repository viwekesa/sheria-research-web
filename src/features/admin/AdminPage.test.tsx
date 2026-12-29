import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setToken } from '@/auth/token';
import { API } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { installNodeMultipart } from '@/test/nodeMultipart';
import { renderApp } from '@/test/renderWithProviders';
import { StatsPanel } from './StatsPanel';
import { UploadPanel } from './UploadPanel';

installNodeMultipart();

const txt = (name: string, body = 'synthetic judgment text') =>
  new File([body], name, { type: 'text/plain' });

function openAdmin() {
  setToken('dev.admin');
  renderApp('/admin');
  return userEvent.setup();
}

const chooser = () => screen.findByLabelText(/choose \.txt files/i);

describe('Admin: corpus statistics', () => {
  it('shows totals by court and year', async () => {
    openAdmin();
    expect(await screen.findByText(/judgments in the corpus/i)).toBeInTheDocument();
    const byCourt = screen.getByRole('table', { name: 'Judgments by court' });
    expect(within(byCourt).getByText('Court of Appeal')).toBeInTheDocument();
    const byYear = screen.getByRole('table', { name: 'Judgments by year' });
    expect(within(byYear).getByText('2021')).toBeInTheDocument();
    expect(screen.getByText(/no files have been skipped/i)).toBeInTheDocument();
  });

  it('has an empty state', async () => {
    server.use(
      http.get(`${API}/admin/corpus/stats`, () =>
        HttpResponse.json({ by_court: [], by_year: [], skipped: [] }),
      ),
    );
    openAdmin();
    expect(await screen.findByText('The corpus is empty')).toBeInTheDocument();
  });

  it('shows problem+json errors', async () => {
    server.use(
      http.get(`${API}/admin/corpus/stats`, () =>
        HttpResponse.json(
          { type: 'stats.down', title: 'Statistics unavailable', status: 503 },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    openAdmin();
    expect(await screen.findByText('Statistics unavailable')).toBeInTheDocument();
  });
});

describe('Admin: upload', () => {
  it('uploads .txt files and reports each result, then refreshes the stats', async () => {
    const user = openAdmin();
    await screen.findByText(/judgments in the corpus/i);
    const before = Number(
      screen.getByText(/judgments in the corpus/i).querySelector('strong')?.textContent,
    );

    await user.upload(await chooser(), [txt('a-2024.txt'), txt('b-nocite.txt')]);
    expect(screen.getByRole('list', { name: /files to upload/i })).toHaveTextContent('a-2024.txt');
    await user.click(screen.getByRole('button', { name: /upload 2 files/i }));

    const results = await screen.findByRole('list', { name: /upload results/i });
    expect(within(results).getByText('Ingested')).toBeInTheDocument();
    expect(within(results).getByText('Skipped: no citation found')).toBeInTheDocument();
    expect(screen.getByText('1 ingested, 0 duplicate, 1 skipped')).toBeInTheDocument();

    // Selection is cleared and the stats reflect the change.
    expect(screen.queryByRole('list', { name: /files to upload/i })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        Number(screen.getByText(/judgments in the corpus/i).querySelector('strong')?.textContent),
      ).toBe(before + 1),
    );
    expect(await screen.findByText('b-nocite.txt', { selector: 'td' })).toBeInTheDocument(); // skipped list
  });

  it('flags duplicates', async () => {
    const user = openAdmin();
    await user.upload(await chooser(), txt('same.txt'));
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    await screen.findByText('Ingested');

    await user.upload(await chooser(), txt('same.txt'));
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText(/duplicate, already in the corpus/i)).toBeInTheDocument();
  });

  it('leaves out files that are not .txt, and lets you remove one', async () => {
    const user = openAdmin();
    const input = await chooser();
    await user.upload(input, [
      txt('ok.txt'),
      new File(['x'], 'bad.pdf', { type: 'application/pdf' }),
    ]);
    // `accept` filters in a real file dialog; userEvent honours it, so assert the list either way.
    const list = screen.getByRole('list', { name: /files to upload/i });
    expect(list).toHaveTextContent('ok.txt');
    expect(list).not.toHaveTextContent('bad.pdf');

    await user.click(screen.getByRole('button', { name: /remove ok\.txt/i }));
    expect(screen.queryByRole('list', { name: /files to upload/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeDisabled();
  });

  it('keeps the selection and shows the server error if the upload fails', async () => {
    server.use(
      http.post(`${API}/admin/corpus`, () =>
        HttpResponse.json(
          { type: 'corpus.too_large', title: 'Upload too large', status: 413 },
          { status: 413, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = openAdmin();
    await user.upload(await chooser(), txt('big.txt'));
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText('Upload too large')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: /files to upload/i })).toHaveTextContent('big.txt');
  });

  it('sends real multipart form data', async () => {
    let contentType: string | null = null;
    let names: string[] = [];
    server.use(
      http.post(`${API}/admin/corpus`, async ({ request }) => {
        contentType = request.headers.get('Content-Type');
        names = (await request.clone().formData()).getAll('files').map((f) => (f as File).name);
      }),
    );
    const user = openAdmin();
    await user.upload(await chooser(), [txt('one.txt'), txt('two.txt')]);
    await user.click(screen.getByRole('button', { name: /upload 2 files/i }));
    await screen.findByRole('list', { name: /upload results/i });
    expect(contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(names).toEqual(['one.txt', 'two.txt']);
  });
});

describe('role enforcement is the server’s job', () => {
  it('shows the server’s 403 if a non-admin reaches the stats (UI guard bypassed)', async () => {
    setToken('dev.advocate');
    renderApp('/', [{ path: '/', element: <StatsPanel /> }]);
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
  });

  it('shows the server’s 403 if a non-admin uploads (UI guard bypassed)', async () => {
    setToken('dev.advocate');
    renderApp('/', [{ path: '/', element: <UploadPanel /> }]);
    const user = userEvent.setup();
    await user.upload(await chooser(), txt('x.txt'));
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
  });
});
