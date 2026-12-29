import { render, screen, within } from '@testing-library/react';
import { Providers } from '@/app/Providers';
import { createQueryClient } from '@/app/queryClient';
import type { AuditEntry } from './citations';
import { NoteMarkdown } from './NoteMarkdown';

const audit: AuditEntry[] = [
  { citation: '[2021] KECA 100 (KLR)', status: 'VERIFIED' },
  { citation: '[2019] KEHC 2010 (KLR)', status: 'PARTIAL' },
];

const renderMd = (markdown: string, a: AuditEntry[] = audit) =>
  render(
    <Providers client={createQueryClient()}>
      <NoteMarkdown markdown={markdown} audit={a} />
    </Providers>,
  );

describe('NoteMarkdown', () => {
  it('puts a badge after every citation, using the audited status', () => {
    const { container } = renderMd(
      'A [2021] KECA 100 (KLR), B [2019] KEHC 2010 (KLR), C [2015] KESC 7 (KLR).',
    );
    const statuses = [...container.querySelectorAll('[data-status]')].map((n) =>
      n.getAttribute('data-status'),
    );
    expect(statuses).toEqual(['VERIFIED', 'PARTIAL', 'UNVERIFIED']);
  });

  it('badges citations in lists and tables too', () => {
    const { container } = renderMd(
      '- [2021] KECA 100 (KLR)\n\n| a |\n|---|\n| [2015] KESC 7 (KLR) |',
    );
    expect(container.querySelectorAll('li [data-status="VERIFIED"]')).toHaveLength(1);
    expect(container.querySelectorAll('td [data-status="UNVERIFIED"]')).toHaveLength(1);
  });

  it('does not badge citations inside code spans', () => {
    const { container } = renderMd('Literal `[2021] KECA 100 (KLR)` here.');
    expect(container.querySelector('[data-status]')).toBeNull();
  });

  it('renders markdown structure, with headings below the page h1/h2', () => {
    renderMd('# Title\n\n## Sub\n\n**bold** text');
    expect(screen.getByRole('heading', { name: 'Title', level: 3 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sub', level: 4 })).toBeInTheDocument();
    expect(screen.getByText('bold').tagName).toBe('STRONG');
  });

  it('never renders raw HTML from the note', () => {
    const { container } = renderMd(
      'Hello <script>window.__pwned = 1</script><img src=x onerror="1"> world',
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('opens links safely and drops javascript: URLs', () => {
    renderMd('[ok](https://example.test) and [bad](javascript:alert(1))');
    const ok = screen.getByRole('link', { name: 'ok' });
    expect(ok).toHaveAttribute('rel', 'noopener noreferrer');
    expect(
      within(document.body).queryByRole('link', { name: 'bad' })?.getAttribute('href') ?? '',
    ).not.toMatch(/^javascript:/i);
  });
});
