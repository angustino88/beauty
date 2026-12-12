import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const MOCK_USER = {
  data: {
    id: 7,
    username: 'alex.chen',
    display_name: 'Alex Chen',
    email: 'alex.chen@bosch.com',
    avatar_url: null,
    roles: [{ value: 'admin', label: 'Administrator' }],
    effective_permissions: {
      labs: [
        { value: 'lab_operations.manage', label: 'Manage lab operations' },
        { value: 'finance.manage', label: 'Manage finance' },
      ],
    },
  },
};

const MOCK_SUMMARY = {
  data: {
    total_benches: 12,
    activity_distribution: { free: 6, active: 4, inactive: 1, maintaining: 1, offline: 0 },
  },
};

const MOCK_DASHBOARD = {
  data: [
    {
      id: 101,
      sku: 'BCH-ADAS-01',
      name: 'ADAS HIL Bench 01',
      bench_group: { id: 1, name: 'ADAS Validation' },
      computing: {
        name: 'PC-ADAS-01',
        ip_address: '10.42.18.101',
        activity_status: 'free',
        remote_user: null,
        remote_user_display_name: null,
      },
      is_favorite: true,
      current_booking: null,
      samples: [{ id: 11, sku: 'SMP-01', name: 'Radar Gen5' }],
      licenses: [],
    },
  ],
  meta: { pagination: { count: 1, page: 1, page_size: 10 } },
};

async function attachApiMocks(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript((initialTheme) => {
    window.localStorage.setItem('lm:hasSession', '1');
    window.localStorage.setItem('labmango:theme', initialTheme);
    window.localStorage.setItem('labmango:season', 'off');
    window.sessionStorage.setItem('lm:csrf_token', 'test-csrf-token');
  }, theme);

  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/api/csrf-token')) return route.fulfill({ json: { data: { csrf_token: 'test-csrf-token' } } });
    if (pathname.endsWith('/api/refresh-token')) return route.fulfill({ json: { data: { access: 'mock-access-token' } } });
    if (pathname.endsWith('/api/users/me')) return route.fulfill({ json: MOCK_USER });
    if (pathname.endsWith('/api/labs/dashboard/summary')) return route.fulfill({ json: MOCK_SUMMARY });
    if (pathname.endsWith('/api/labs/dashboard')) return route.fulfill({ json: MOCK_DASHBOARD });
    if (pathname.endsWith('/api/labs/bench-groups')) {
      return route.fulfill({ json: { data: [{ id: 1, name: 'ADAS Validation' }] } });
    }
    return route.fulfill({ json: { data: [], meta: { pagination: { count: 0 } } } });
  });
}

test('BroadcastChannel synchronizes Light/Dark theme instantaneously across sibling tabs', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const tab1 = await context.newPage();
  const tab2 = await context.newPage();
  const errors: string[] = [];
  tab1.on('pageerror', (err) => errors.push(`tab1: ${err.message}`));
  tab2.on('pageerror', (err) => errors.push(`tab2: ${err.message}`));

  await attachApiMocks(tab1, 'light');
  await attachApiMocks(tab2, 'light');

  await Promise.all([
    tab1.goto('/dashboard', { waitUntil: 'domcontentloaded' }),
    tab2.goto('/dashboard', { waitUntil: 'domcontentloaded' }),
  ]);

  await expect(tab1.getByText('ADAS HIL Bench 01')).toBeVisible();
  await expect(tab2.getByText('ADAS HIL Bench 01')).toBeVisible();
  await expect(tab2.locator('html')).toHaveAttribute('data-theme', 'light');

  await tab1.getByRole('button', { name: /switch to dark mode/i }).click();

  await expect(tab1.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(tab2.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(errors).toEqual([]);

  await context.close();
});

test('hovering a sidebar navigation link speculatively prefetches its lazy route chunk', async ({ page }) => {
  await attachApiMocks(page, 'light');
  const requestedScripts: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/assets/') && req.url().endsWith('.js')) {
      requestedScripts.push(req.url());
    }
  });

  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('ADAS HIL Bench 01')).toBeVisible();

  const beforeHover = requestedScripts.some((u) => u.includes('Leaderboard'));
  expect(beforeHover).toBe(false);

  await page.getByRole('link', { name: 'Leaderboard' }).hover();
  await expect.poll(() => requestedScripts.some((u) => u.includes('Leaderboard'))).toBe(true);
});

test('Web Vitals + LoAF telemetry observer mounts and React Compiler renders Dashboard cleanly', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await attachApiMocks(page, 'light');
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('ADAS HIL Bench 01')).toBeVisible();

  const perf = await page.evaluate(() => {
    const fn = (window as unknown as { __LM_PERF__?: () => { cls: number; loafCount: number; lcpMs: number | null } }).__LM_PERF__;
    return fn ? fn() : null;
  });

  expect(perf).not.toBeNull();
  expect(typeof perf?.cls).toBe('number');
  expect(typeof perf?.loafCount).toBe('number');
  expect(pageErrors).toEqual([]);
});

test('Dashboard has zero critical WCAG 2.2 AA accessibility violations in Light and Dark modes', async ({ page }) => {
  await attachApiMocks(page, 'light');
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('ADAS HIL Bench 01')).toBeVisible();

  const lightScan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const lightCritical = lightScan.violations.filter((v) => v.impact === 'critical');
  expect(lightCritical).toEqual([]);

  await page.getByRole('button', { name: /switch to dark mode/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const darkScan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const darkCritical = darkScan.violations.filter((v) => v.impact === 'critical');
  expect(darkCritical).toEqual([]);
});
