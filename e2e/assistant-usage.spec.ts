import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

// Needs a build that knows a chatbot: VITE_WS_URL_CHATBOT=ws://127.0.0.1:4173/chatbot/ws npm run build
const totals = (over: Record<string, number> = {}) => ({
  turns: 40, input_tokens: 60_000, cache_read_tokens: 300_000, cache_write_tokens: 20_000, output_tokens: 16_000, total_tokens: 396_000,
  cost_usd: 0.0195, p50_latency_ms: 2400, p95_latency_ms: 6100, errors: 1, turn_limited: 0, budget_blocked: 2, ...over,
});
const report = (days: number, over: Record<string, unknown> = {}) => ({
  days,
  active_users: 2,
  totals: totals({ turns: days * 40 }),
  per_day: Array.from({ length: days }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, 31 - i)).toISOString().slice(0, 10), ...totals() })),
  top_users: [
    { user_id: 5, name: 'Alice Nguyen', tokens: 300_000, turns: 30, cost_usd: 0.015 },
    { user_id: 6, name: null, tokens: 96_000, turns: 10, cost_usd: 0.0045 },
  ],
  budget: { daily_max_cost_usd: 20, spent_today_usd: 17 },
  model: 'claude-haiku-5-5',
  ...over,
});

async function open(page: Page, permissions = ['dashboard.read', 'workbook.import']) {
  await setupAuthenticatedSession(page, { permissions });
  await page.goto('/assistant-usage');
}

async function skipWithoutChatbot(page: Page) {
  await expect(page.getByRole('heading', { name: 'Assistant usage' })).toBeVisible();
  test.skip(await page.getByText('not configured for this environment').isVisible(), 'built without VITE_WS_URL_CHATBOT');
}

test('an administrator reads the usage and changes the period', async ({ page }) => {
  await page.route('**/usage/report**', async (route) => {
    expect(route.request().headers().authorization).toBe('Bearer mock-access-token');
    expect(route.request().headers()['x-csrftoken']).toBeUndefined();
    await route.fulfill({ json: { data: report(Number(new URL(route.request().url()).searchParams.get('days'))) } });
  });
  await open(page);
  await skipWithoutChatbot(page);

  const tiles = page.getByRole('region', { name: 'Totals' });
  await expect(tiles).toContainText('396k');
  await expect(tiles).toContainText('1 error, 0 too long, 2 over a daily limit');
  await expect(page.getByRole('progressbar', { name: 'Spent today' })).toHaveAttribute('aria-valuenow', '85');
  await expect(page.getByText('Close to the limit')).toBeVisible();
  const people = page.getByRole('region', { name: 'People who use it most' });
  await expect(people.getByRole('row', { name: /Alice Nguyen/ })).toContainText('76%');
  await expect(people.getByText('User 6')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Day by day' }).getByText('25 Dec 2026')).toBeVisible();

  await page.getByRole('radio', { name: '30 days' }).click();
  await expect(page.getByRole('region', { name: 'Day by day' }).getByText('02 Dec 2026')).toBeVisible();
});

test('a failure and an empty period do not look the same', async ({ page }) => {
  let failing = true;
  await page.route('**/usage/report**', (route) => failing
    ? route.fulfill({ status: 503, json: { error: { code: 'upstream_unavailable', message: 'LabMango is not reachable right now.' } } })
    : route.fulfill({ json: { data: report(7, { totals: totals({ turns: 0, budget_blocked: 0 }), top_users: [] }) } }));
  await open(page);
  await skipWithoutChatbot(page);
  await expect(page.getByText('Unable to load the usage')).toBeVisible();
  failing = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No usage in this period')).toBeVisible();
});

test('other people cannot open the page', async ({ page }) => {
  let asked = false;
  await page.route('**/usage/report**', (route) => { asked = true; return route.fulfill({ json: { data: report(7) } }); });
  await open(page, ['dashboard.read', 'lab_operations.manage']);
  await expect(page).toHaveTitle('Access denied · LabMango');
  await expect(page.getByRole('link', { name: 'Assistant usage' })).toHaveCount(0);
  expect(asked).toBe(false);
});
