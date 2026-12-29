import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(
    axe.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary ?? ''}`),
    })),
  ).toEqual([]);
}

test('History: lists, pages and filters past runs', async ({ page }) => {
  await page.goto('/history');
  const table = page.getByRole('table', { name: 'Past research runs' });
  await expect(table.getByRole('row')).toHaveCount(21); // header + 20
  await expectNoAxeViolations(page);

  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(table.getByRole('row')).toHaveCount(27); // header + 26 seeded
  await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Status' }).click();
  await page.getByRole('option', { name: 'Failed' }).click();
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(table.getByRole('row')).toHaveCount(5); // header + 4 failed
  await expect(table.getByText('Failed')).toHaveCount(4);

  // Back to the unfiltered list, which is cached with both pages already loaded.
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(table.getByRole('row')).toHaveCount(27);

  // Filters are not written to the URL or to storage.
  expect(new URL(page.url()).search).toBe('');
  expect(await page.evaluate(() => window.localStorage.length + window.sessionStorage.length)).toBe(
    0,
  );
});

test('Case search: direct search, then open the judgment', async ({ page }) => {
  await page.goto('/cases');
  await expect(page.getByText(/no AI is used/i)).toBeVisible();
  await page.getByLabel('Search terms').fill('waiver');
  await page.getByRole('button', { name: 'Search' }).click();

  const results = page.getByRole('region', { name: 'Search results' });
  await expect(results.getByRole('link', { name: 'Mwangi Test v Njeri Example' })).toBeVisible();
  await expectNoAxeViolations(page);

  await results.getByRole('link', { name: 'Mwangi Test v Njeri Example' }).click();
  await expect(page).toHaveURL(/\/cases\/%5B2021%5D/);
  await expect(page.getByRole('heading', { name: 'Mwangi Test v Njeri Example' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Judgment text' })).toContainText(
    'JUDGMENT OF THE COURT',
  );
  await expectNoAxeViolations(page);
});

test('an approval card opens the full judgment with the passage highlighted', async ({ page }) => {
  await page.goto('/');
  await page
    .getByLabel('Research question')
    .fill('Does accepting rent after notice waive the breach?');
  await page.getByRole('button', { name: 'Review before sending' }).click();
  await page.getByRole('button', { name: 'Send to research agent' }).click();

  const card = page.getByRole('region', { name: 'Mwangi Test v Njeri Example' });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.getByRole('link', { name: 'Open the full judgment' }).click();

  await expect(page.getByRole('article', { name: 'Judgment text' })).toBeVisible();
  const mark = page.locator('article mark');
  await expect(mark).toContainText('accepts rent after notice of termination');
  await expect(mark).toBeInViewport();

  // The hand-off lives in memory only: nothing about it is in the URL or in storage.
  expect(new URL(page.url()).search).toBe('');
  expect(await page.evaluate(() => JSON.stringify(window.history.state))).not.toContain(
    'accepts rent',
  );
  expect(await page.evaluate(() => window.localStorage.length + window.sessionStorage.length)).toBe(
    0,
  );
});
