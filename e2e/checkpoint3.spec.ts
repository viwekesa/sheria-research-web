import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// A short viewport forces the note page to scroll, so the sticky banner is really exercised.
test.use({ viewport: { width: 1100, height: 420 } });

test('Checkpoint 3: audited note with badges, standing banner and Word export', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByLabel('Research question')
    .fill('Does accepting rent after notice waive the breach?');
  await page.getByRole('button', { name: 'Review before sending' }).click();
  await page.getByRole('button', { name: 'Send to research agent' }).click();

  const cardA = page.getByRole('region', { name: 'Mwangi Test v Njeri Example' });
  const cardB = page.getByRole('region', { name: 'Otieno Sample v Kamau Demo Ltd' });
  await cardA.getByRole('button', { name: 'Approve authority' }).click({ timeout: 15_000 });
  await cardB.getByRole('button', { name: 'Approve authority' }).click();

  await expect(page.getByRole('heading', { name: 'Research note', exact: true })).toBeVisible({
    timeout: 10_000,
  });

  // Standing banner, with the exact wording.
  const banner = page.getByRole('note');
  await expect(banner).toContainText(
    'Research aid, not legal advice. Verify authorities and check subsequent history.',
  );

  // All three states are present, each with visible text (not colour alone).
  const audit = page.getByRole('region', { name: 'Citation audit' });
  for (const status of ['VERIFIED', 'PARTIAL', 'UNVERIFIED']) {
    await expect(audit.getByText(status, { exact: true }).first()).toBeVisible();
  }
  await expect(audit.getByText('1 citation could not be verified')).toBeVisible();
  await expect(page.locator('p [data-status="UNVERIFIED"]').first()).toBeVisible();

  // The banner stays on screen while the page scrolls.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const box = await banner.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect(box?.y ?? 999).toBeLessThan(40);
  await expect(banner).toBeInViewport();

  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(
    axe.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary ?? ''}`),
    })),
  ).toEqual([]);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export to Word' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('research-note.docx');

  const storage = await page.evaluate(() => ({
    local: JSON.stringify(window.localStorage),
    session: JSON.stringify(window.sessionStorage),
  }));
  expect(storage).toEqual({ local: '{}', session: '{}' });
});
