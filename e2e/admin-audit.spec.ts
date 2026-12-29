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

test('Admin: upload judgments over real multipart and see the stats update', async ({ page }) => {
  await page.goto('/admin?role=admin');
  await expect(page.getByText(/judgments in the corpus/i)).toBeVisible();
  await expect(page.getByRole('table', { name: 'Judgments by court' })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByLabel('Choose .txt files').setInputFiles([
    { name: 'a-2024.txt', mimeType: 'text/plain', buffer: Buffer.from('synthetic judgment') },
    { name: 'b-nocite.txt', mimeType: 'text/plain', buffer: Buffer.from('synthetic judgment') },
  ]);
  await page.getByRole('button', { name: 'Upload 2 files' }).click();

  const results = page.getByRole('list', { name: 'Upload results' });
  await expect(results.getByText('Ingested')).toBeVisible();
  await expect(results.getByText('Skipped: no citation found')).toBeVisible();
  await expect(page.getByText('1 ingested, 0 duplicate, 1 skipped')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Skipped files' })).toContainText('b-nocite.txt');
  await expectNoAxeViolations(page);

  // Chosen files are not retained after the upload, and nothing is stored in the browser.
  await expect(page.getByRole('list', { name: 'Files to upload' })).toHaveCount(0);
  expect(await page.evaluate(() => window.localStorage.length + window.sessionStorage.length)).toBe(
    0,
  );
});

test('Audit: compliance can filter the trail by run', async ({ page }) => {
  await page.goto('/audit?role=compliance');
  const table = page.getByRole('table', { name: 'Audit events' });
  await expect(table.getByRole('row')).toHaveCount(21); // header + 20
  await expectNoAxeViolations(page);

  await page.getByLabel('Run ID').fill('0a1b2c3d-0000-4000-8000-000000000001');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeVisible();
  // The synthetic trail has 8 events for this run: header + 8 rows, every one for that run.
  await expect(table.getByRole('row')).toHaveCount(9);
  await expect(
    table.getByRole('row').filter({ hasText: '0a1b2c3d-0000-4000-8000-000000000001' }),
  ).toHaveCount(8);
  await expect(page).toHaveURL(/\/audit\?role=compliance$/); // filters are not put in the URL
});

test('role-based navigation: each role only sees its own links, and the pages are guarded', async ({
  page,
}) => {
  await page.goto('/?role=advocate');
  await expect(page.getByRole('link', { name: 'History' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Audit' })).toHaveCount(0);

  await page.goto('/admin?role=advocate');
  await expect(page.getByText(/don't have access to this page/i)).toBeVisible();
  await page.goto('/audit?role=admin');
  await expect(page.getByText(/don't have access to this page/i)).toBeVisible();

  await page.goto('/?role=admin');
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Audit' })).toHaveCount(0);
  await page.goto('/?role=compliance');
  await expect(page.getByRole('link', { name: 'Audit' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
});
