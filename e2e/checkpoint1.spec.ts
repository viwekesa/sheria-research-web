import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Synthetic data only.
const QUESTION = 'Is Wanjiru Test liable? Email tenant@example.test, PIN A123456789Z.';

test('Checkpoint 1: preview, edit, then explicit send', async ({ page }) => {
  const outbound: string[] = [];
  page.on('request', (req) => {
    if (
      req.method() === 'POST' &&
      /\/api\/v1\/runs\/[^/]+\/outbound$/.test(new URL(req.url()).pathname)
    ) {
      outbound.push(req.postData() ?? '');
    }
  });

  await page.goto('/');
  await page.getByLabel('Research question').fill(QUESTION);
  await page.getByRole('button', { name: 'Review before sending' }).click();

  await expect(page.getByRole('heading', { name: 'Check what will be sent' })).toBeVisible();
  await expect(page.getByText('Names are not detected automatically')).toBeVisible();
  await expect(page.locator('mark')).toHaveText(['[EMAIL]', '[KRA_PIN]']);
  await expect(page.getByText('Wanjiru Test')).toBeVisible();

  // Nothing has been sent, and no action button has focus.
  expect(outbound).toEqual([]);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BUTTON');

  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary ?? ''}`),
    })),
  ).toEqual([]);

  // Edit out the name and re-check.
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Revised question').fill('Is the tenant liable? Email [EMAIL].');
  await page.getByRole('button', { name: 'Re-check redactions' }).click();
  await expect(page.getByRole('button', { name: 'Send to research agent' })).toBeVisible();
  await expect(page.getByText('Wanjiru Test')).toHaveCount(0);
  expect(outbound).toHaveLength(1);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BUTTON');

  // Keyboard-only: Enter on the page does not send; an explicit activation does.
  await page.keyboard.press('Enter');
  expect(outbound).toHaveLength(1);
  await page.getByRole('button', { name: 'Send to research agent' }).click();
  await expect(page.getByRole('heading', { name: 'Research progress' })).toBeVisible();
  expect(outbound).toHaveLength(2);

  const storage = await page.evaluate(() => ({
    local: JSON.stringify(window.localStorage),
    session: JSON.stringify(window.sessionStorage),
  }));
  expect(storage).toEqual({ local: '{}', session: '{}' });
});
