import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Synthetic data only. The mock server runs in the browser via MSW.
async function startRun(page: Page, question: string) {
  await page.goto('/');
  await page.getByLabel('Research question').fill(question);
  await page.getByRole('button', { name: 'Review before sending' }).click();
  await page.getByRole('button', { name: 'Send to research agent' }).click();
}

const decisionRequests = (page: Page) => {
  const seen: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && /\/authorities\//.test(new URL(req.url()).pathname)) {
      seen.push(req.postData() ?? '');
    }
  });
  return seen;
};

test('Checkpoint 2: live progress, two approvals decided by keyboard, run resumes', async ({
  page,
}) => {
  const decisions = decisionRequests(page);
  await startRun(page, 'Does accepting rent after notice waive the breach?');

  await expect(page.getByText('Searching the corpus')).toBeVisible();
  await expect(page.getByText('Reading [2021] KECA 100 (KLR)')).toBeVisible();

  const cardA = page.getByRole('region', { name: 'Mwangi Test v Njeri Example' });
  const cardB = page.getByRole('region', { name: 'Otieno Sample v Kamau Demo Ltd' });
  await expect(cardA).toBeVisible({ timeout: 10_000 });
  await expect(cardB).toBeVisible();

  // Proposition, court, weight, and the quote highlighted inside the surrounding judgment text.
  await expect(cardA.getByText('Court of Appeal')).toBeVisible();
  await expect(cardA.getByText('Binding')).toBeVisible();
  await expect(cardA.locator('mark')).toContainText('accepts rent after notice of termination');
  await expect(cardA.getByText(/On waiver, we hold as follows/)).toBeVisible();
  await expect(cardA.getByText(/Expires in/)).toBeVisible();

  // Neither decision button has focus on arrival.
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BUTTON');

  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(
    axe.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary ?? ''}`),
    })),
  ).toEqual([]);

  // Enter in the note field must never decide.
  const note = cardA.getByLabel('Note (optional)');
  await note.focus();
  await page.keyboard.type('Checked against the law report.');
  await page.keyboard.press('Enter');
  expect(decisions).toEqual([]);

  // Keyboard-only: tab from the note to the buttons and activate explicitly.
  await page.keyboard.press('Tab');
  await expect(cardA.getByRole('button', { name: 'Approve authority' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cardA).toHaveCount(0);
  expect(decisions).toHaveLength(1);
  expect(decisions[0]).toContain('"decision":"approve"');
  expect(decisions[0]).toContain('Checked against the law report.');

  // The run has not resumed: one authority is still undecided.
  await expect(cardB).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Research note', exact: true })).toHaveCount(0);

  await cardB.getByRole('button', { name: 'Deny authority' }).click();
  await expect(page.getByRole('heading', { name: 'Research note', exact: true })).toBeVisible({
    timeout: 10_000,
  });
  expect(decisions).toHaveLength(2);

  const storage = await page.evaluate(() => ({
    local: JSON.stringify(window.localStorage),
    session: JSON.stringify(window.sessionStorage),
  }));
  expect(storage).toEqual({ local: '{}', session: '{}' });
});

test('Checkpoint 2: undecided authorities expire and are shown as denied', async ({ page }) => {
  await startRun(page, 'Question about arrears #expiry');
  await expect(page.getByRole('region', { name: 'Mwangi Test v Njeri Example' })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText('Approval timed out')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Expired, treated as denied')).toHaveCount(2);
});

test('a failed run shows the reason', async ({ page }) => {
  await startRun(page, 'Question about arrears #failed');
  await expect(page.getByText('The run failed')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/search service was unavailable/i)).toBeVisible();
});
