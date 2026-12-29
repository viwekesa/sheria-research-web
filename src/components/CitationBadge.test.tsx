import { render, screen } from '@testing-library/react';
import { Providers } from '@/app/Providers';
import { createQueryClient } from '@/app/queryClient';
import { CitationBadge, type CitationStatus } from './CitationBadge';

const ICON = {
  VERIFIED: 'CheckCircleIcon',
  PARTIAL: 'ContrastIcon',
  UNVERIFIED: 'ReportProblemIcon',
} as const;

function renderBadge(status: CitationStatus) {
  return render(
    <Providers client={createQueryClient()}>
      <CitationBadge status={status} />
    </Providers>,
  );
}

describe('CitationBadge', () => {
  it.each(['VERIFIED', 'PARTIAL', 'UNVERIFIED'] as const)(
    '%s uses text and a distinct icon, not colour alone',
    (status) => {
      const { container } = renderBadge(status);
      expect(screen.getByText(status)).toBeVisible();
      expect(screen.getByText(/citation status/i)).toBeInTheDocument(); // screen-reader prefix
      expect(container.querySelector(`[data-testid="${ICON[status]}"]`)).not.toBeNull();
      expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    },
  );

  it('uses a different icon for every status', () => {
    const icons = (['VERIFIED', 'PARTIAL', 'UNVERIFIED'] as const).map((s) => {
      const { container, unmount } = renderBadge(s);
      const id = container.querySelector('svg')?.getAttribute('data-testid');
      unmount();
      return id;
    });
    expect(new Set(icons).size).toBe(3);
  });
});
