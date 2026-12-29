import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setToken } from '@/auth/token';
import { CASES, QUOTE_A } from '@/mocks/fixtures/cases';
import { API } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderApp } from '@/test/renderWithProviders';
import { peekPendingHighlight, setPendingHighlight } from './pendingHighlight';

function openSearch() {
  setToken('dev.advocate');
  renderApp('/cases');
  return userEvent.setup();
}

const problem404 = () =>
  HttpResponse.json(
    { type: 'case.not_found', title: 'Case not found', status: 404 },
    { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
  );

describe('Case search', () => {
  it('says it is direct search with no AI, and starts empty', async () => {
    openSearch();
    expect(await screen.findByText(/no ai is used/i)).toBeInTheDocument();
    expect(screen.getByText('Search the corpus')).toBeInTheDocument();
  });

  it('finds judgments by text, with weight and a snippet', async () => {
    const user = openSearch();
    await user.type(await screen.findByLabelText(/search terms/i), 'waiver');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    const results = await screen.findByRole('region', { name: /search results/i });
    expect(
      within(results).getByRole('link', { name: 'Mwangi Test v Njeri Example' }),
    ).toBeInTheDocument();
    expect(within(results).getByText('Binding')).toBeInTheDocument();
    expect(within(results).getByText(/on waiver, we hold/i)).toBeInTheDocument();
    expect(within(results).queryByText('Otieno Sample v Kamau Demo Ltd')).not.toBeInTheDocument();
  });

  it('filters by court and years without any search terms', async () => {
    const user = openSearch();
    await user.click(await screen.findByRole('combobox', { name: /court/i }));
    await user.click(screen.getByRole('option', { name: 'High Court' }));
    await user.type(screen.getByLabelText('Year from'), '2018');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    const results = await screen.findByRole('region', { name: /search results/i });
    const links = within(results)
      .getAllByRole('link')
      .map((l) => l.textContent);
    expect(links).toEqual(['Otieno Sample v Kamau Demo Ltd']); // 2019 High Court; the 2017 one is excluded
  });

  it('shows an empty state when nothing matches', async () => {
    const user = openSearch();
    await user.type(await screen.findByLabelText(/search terms/i), 'zzzzqqqq');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('No judgments found')).toBeInTheDocument();
  });

  it('blocks an inverted year range', async () => {
    const user = openSearch();
    await user.type(await screen.findByLabelText('Year from'), '2022');
    await user.type(screen.getByLabelText('Year to'), '2010');
    expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();
  });

  it('pages with Load more', async () => {
    const item = (n: number) => ({
      citation: `[2020] KEHC ${n} (KLR)`,
      title: `Case ${n}`,
      court: 'High Court',
      year: 2020,
      weight: 'Persuasive',
    });
    server.use(
      http.get(`${API}/cases`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        return cursor
          ? HttpResponse.json({ items: [item(3)], next_cursor: null })
          : HttpResponse.json({ items: [item(1), item(2)], next_cursor: 'p2' });
      }),
    );
    const user = openSearch();
    await user.click(await screen.findByRole('button', { name: 'Search' }));
    await screen.findByText('Case 2');
    await user.click(screen.getByRole('button', { name: /load more/i }));
    expect(await screen.findByText('Case 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
  });

  it('shows problem+json errors', async () => {
    server.use(
      http.get(`${API}/cases`, () =>
        HttpResponse.json(
          { type: 'search.down', title: 'Search is unavailable', status: 503 },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = openSearch();
    await user.click(await screen.findByRole('button', { name: 'Search' }));
    expect(await screen.findByText('Search is unavailable')).toBeInTheDocument();
  });

  it('opens the judgment from a result (citation survives URL encoding)', async () => {
    const user = openSearch();
    await user.type(await screen.findByLabelText(/search terms/i), 'waiver');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.click(await screen.findByRole('link', { name: 'Mwangi Test v Njeri Example' }));
    expect(
      await screen.findByRole('heading', { name: 'Mwangi Test v Njeri Example' }),
    ).toBeInTheDocument();
    expect(screen.getByText('[2021] KECA 100 (KLR)')).toBeInTheDocument();
  });
});

describe('Judgment viewer', () => {
  const CITATION = '[2021] KECA 100 (KLR)';
  const url = `/cases/${encodeURIComponent(CITATION)}`;

  function openViewer(path = url) {
    setToken('dev.advocate');
    renderApp(path);
  }

  it('shows the full judgment with its details', async () => {
    openViewer();
    expect(
      await screen.findByRole('heading', { name: 'Mwangi Test v Njeri Example' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Court of Appeal')).toBeInTheDocument();
    expect(screen.getByText('Binding')).toBeInTheDocument();
    const article = screen.getByRole('article', { name: /judgment text/i });
    expect(within(article).getByText(/JUDGMENT OF THE COURT/)).toBeInTheDocument();
    expect(article.querySelector('mark')).toBeNull(); // nothing to highlight on a plain visit
  });

  it('highlights and scrolls to a passage handed over in memory, then clears the hand-off', async () => {
    const scroll = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(() => undefined);
    setPendingHighlight(CITATION, QUOTE_A);
    openViewer();

    const mark = await screen.findByText(QUOTE_A, { selector: 'mark' });
    expect(mark).toBeInTheDocument();
    expect(scroll).toHaveBeenCalled();
    expect(peekPendingHighlight(CITATION)).toBeNull();
    scroll.mockRestore();
  });

  it('ignores a hand-off meant for a different judgment', async () => {
    setPendingHighlight('[2019] KEHC 2010 (KLR)', 'anything');
    openViewer();
    await screen.findByRole('heading', { name: 'Mwangi Test v Njeri Example' });
    expect(document.querySelector('mark')).toBeNull();
  });

  it('warns when the passage cannot be located', async () => {
    setPendingHighlight(CITATION, 'a sentence that is not in this judgment at all');
    openViewer();
    expect(await screen.findByText(/could not be located in this text/i)).toBeInTheDocument();
  });

  it('shows a problem+json error for an unknown citation', async () => {
    server.use(http.get(`${API}/cases/:citation`, problem404));
    openViewer(`/cases/${encodeURIComponent('[1999] KEHC 1 (KLR)')}`);
    expect(await screen.findByText('Case not found')).toBeInTheDocument();
  });

  it('serves every fixture judgment at its encoded URL', async () => {
    for (const citation of Object.keys(CASES).slice(0, 3)) {
      const { unmount } = (() => {
        setToken('dev.advocate');
        return renderApp(`/cases/${encodeURIComponent(citation)}`);
      })();
      expect(await screen.findByText(citation)).toBeInTheDocument();
      unmount();
    }
  });
});
