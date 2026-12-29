import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('app shell loads with mocked API, role-aware nav and no storage use', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Case search' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  await expect(page.getByText('Amani Test')).toBeVisible();

  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(storage).toEqual({ local: 0, session: 0 });

  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary ?? ''}`),
    })),
  ).toEqual([]);
});

test('admin nav appears for the admin dev role', async ({ page }) => {
  await page.goto('/?role=admin');
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
});
