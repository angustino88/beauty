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
        { value: 'service_desk.handle', label: 'Handle tickets' },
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

test('dashboard status filter stays onscreen with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await attachApiMocks(page, 'dark');
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Filter Status', exact: true }).click();
  await expect(page.locator('.ui-filter')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Reset', exact: true })).toBeInViewport();
});

test('dashboard pinned headers align with long bench groups at desktop widths', async ({ page }) => {
  await attachApiMocks(page, 'dark');
  const data = Array.from({ length: 10 }, (_, index) => ({
    ...MOCK_DASHBOARD.data[0],
    id: index + 1,
    bench_group: { id: 1, name: 'LAB-BG-001 Radar HIL Integration' },
  }));
  await page.route('**/api/labs/dashboard*', route => route.fulfill({
    json: { data, meta: { pagination: { count: data.length, page: 1, page_size: 10 } } },
  }));
  await page.goto('/dashboard');
  const table = page.locator('.lm-ui-table-wrapper').filter({ hasText: 'Bench group' });
  await expect(table.getByText('ADAS HIL Bench 01').first()).toBeVisible();
  for (const width of [1706, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    await expect.poll(() => table.evaluate(element => {
      const positions = (selector: string) => Array.from(element.querySelectorAll(selector), cell => cell.getBoundingClientRect().left);
      const viewport = element.querySelector('.lm-ui-table-content');
      const firstHeader = element.querySelector('thead th');
      if (!viewport || !firstHeader) return false;
      viewport.scrollTop = 100;
      viewport.scrollLeft = 150;
      if (!viewport.scrollTop || Math.abs(firstHeader.getBoundingClientRect().top - viewport.getBoundingClientRect().top) >= 1) return false;
      const headers = positions('thead th');
      const row = element.querySelector('tbody tr[data-row-key]');
      return row?.children.length === 10 &&
        Array.from(row.children).every((cell, i) => Math.abs(cell.getBoundingClientRect().left - headers[i]) < 1);
    })).toBe(true);
  }
});

for (const mode of ['light', 'dark'] as const) {
  test(`display inventory keeps row colors and create dialog typography consistent in ${mode} mode`, async ({ page }) => {
    await attachApiMocks(page, mode);
    const category = { id: 1, key: 'display', name: 'Display', capabilities: [] };
    const status = { value: 'available', label: 'Available' };
    await page.route('**/api/labs/equipment/reference-data*', route => route.fulfill({
      json: { data: { categories: [category], kinds: [], types: [], manufacturers: [], models: [], statuses: [], departments: [], groups: [], locations: [] } },
    }));
    await page.route('**/api/labs/equipment/status-summary*', route => route.fulfill({
      json: { data: { total_count: 2, unknown_status_count: 0, statuses: [{ status, resource_count: 2 }] } },
    }));
    const data = [1, 2].map(id => ({
      id, sku: `LAB-EQ-DIS-00${id}`, name: `Display Unit ${id}`, display_status: status, category,
      kind: { id: 1, name: 'LAB Display 4K' }, type: { id: 2, name: 'Monitor Standard' },
    }));
    await page.route('**/api/labs/equipment?*', route => route.fulfill({
      json: { data, meta: { pagination: { count: data.length, page: 1, page_size: 10 } } },
    }));
    await page.goto('/lab-equipment/display');
    const rows = page.locator('tr[data-row-key]').filter({ hasText: 'Display Unit' });
    await expect(rows).toHaveCount(2);
    const statusFilter = page.getByRole('button', { name: 'Filter Status', exact: true });
    const statusHeader = page.getByRole('columnheader').filter({ has: statusFilter });
    const statusLabel = statusHeader.locator('.lm-ui-table-column-title');
    const statusBadge = rows.first().getByRole('button', { name: 'Change equipment status: available' });
    const statusHeaderBounds = await statusLabel.boundingBox();
    const statusBadgeBounds = await statusBadge.boundingBox();
    expect(statusHeaderBounds).not.toBeNull();
    expect(statusBadgeBounds).not.toBeNull();
    expect(Math.abs(statusHeaderBounds!.x - statusBadgeBounds!.x)).toBeLessThan(1);

    for (const row of await rows.all()) {
      const colors = await row.evaluate(element => Array.from(element.children, cell => {
        for (let node: Element | null = cell; node; node = node.parentElement) {
          const color = getComputedStyle(node).backgroundColor;
          if (color !== 'rgba(0, 0, 0, 0)') return color;
        }
      }));
      expect(new Set(colors).size, JSON.stringify(colors)).toBe(1);
    }
    await page.getByRole('button', { name: 'New Display', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'New Display', exact: true });
    const heading = dialog.getByRole('heading', { name: 'New Display', exact: true });
    await expect(heading).toHaveCSS('font-family', /Inter/);
    await expect(heading).toHaveCSS('font-weight', '600');
    await expect(dialog.getByPlaceholder('Enter display name')).toBeVisible();
    await expect(dialog.getByPlaceholder('Enter equipment SKU')).toBeFocused();
    await expect(dialog.getByText('Choose or drop an image')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await rows.first().getByRole('button', { name: 'Edit LAB-EQ-DIS-001' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit Display', exact: true });
    const kind = editDialog.locator('.lm-ui-select').filter({ has: page.locator('#kind_id') });
    const clear = kind.getByRole('button', { name: 'Clear', exact: true });
    await expect(clear).toHaveCSS('border-top-width', '0px');
    const contentBounds = await kind.locator('.lm-ui-select-content').boundingBox();
    const clearBounds = await clear.boundingBox();
    const suffixBounds = await kind.locator('.lm-ui-select-suffix').boundingBox();
    expect(clearBounds!.x).toBeGreaterThanOrEqual(contentBounds!.x + contentBounds!.width);
    expect(suffixBounds!.x).toBeGreaterThanOrEqual(clearBounds!.x + clearBounds!.width);
    await clear.press('Enter');
    await expect(kind).toContainText('Select kind');
    await expect(kind.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
    await editDialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    await page.setViewportSize({ width: 390, height: 844 });
    const cells = rows.first().locator('td');
    await expect(cells.nth(0)).toContainText('Display Unit');
    await expect(cells.nth(1)).toContainText('Available');
    await rows.first().scrollIntoViewIfNeeded();
    await expect(cells.nth(1)).toBeInViewport({ ratio: 0.95 });
  });
}

test('sidebar groups fold independently and reveal the active inventory page', async ({ page }) => {
  await attachApiMocks(page);
  await page.goto('/dashboard');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const inventory = nav.getByRole('button', { name: 'Lab inventory', exact: true });
  const equipment = nav.getByRole('button', { name: 'Equipment', exact: true });
  await inventory.press('Enter');
  await expect(inventory).toHaveAttribute('aria-expanded', 'false');
  await expect(equipment).toBeHidden();
  await expect(nav.getByRole('link', { name: 'Dashboard', exact: true })).toBeVisible();
  await inventory.press('Space');
  await equipment.click();
  const display = nav.getByRole('link', { name: 'Displays', exact: true });
  await display.click();
  await expect(display).toHaveAttribute('aria-current', 'page');
});

test('Workspace keeps Leaderboard third and short sections have direct links', async ({ page }) => {
  await attachApiMocks(page);
  await page.goto('/dashboard');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const workspace = nav.getByRole('group', { name: 'Workspace' });
  await expect(workspace.getByRole('link')).toHaveText(['Dashboard', '3D dashboard', 'Leaderboard', 'Site map']);
  for (const name of ['Licenses', 'Lab analytics', 'Lab monitoring', 'Expenses', 'Finance report']) {
    await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
  }
  await workspace.getByRole('link', { name: 'Leaderboard' }).click();
  await expect(page).toHaveURL(/\/leaderboard$/);
});

test('search preserves keyboard focus on submit and clear', async ({ page }) => {
  await attachApiMocks(page);
  await page.goto('/dashboard');
  const field = page.getByPlaceholder('Search benches, groups, computers or users');
  const clear = page.getByRole('button', { name: 'Clear search', exact: true });
  await expect(field).toBeVisible();
  await expect(clear).toHaveCount(0);
  await field.fill('ADAS');
  await field.press('Enter');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('ADAS');
  await field.press('Escape');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('');
  await field.fill('HIL');
  await clear.click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('');
});

test('only the top three enter in podium order and respect reduced motion', async ({ page }) => {
  await attachApiMocks(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const data = ['Avery Park', 'Morgan Lee', 'Jordan Chen', 'Sam Ray'].map((name, i) => ({
    id: i + 1, display_name: name, username: name.split(' ')[0], lab_name: 'Bench ' + (i + 1), score: 98 - i * 5,
  }));
  await page.route('**/api/labs/leaderboard/**', route => route.fulfill({ json: { data } }));
  await page.goto('/leaderboard');
  const slots = page.getByRole('tabpanel').locator('[data-rank]');
  await expect(slots).toHaveCount(3);
  const delays = await slots.evaluateAll(nodes => nodes.map(node => [
    node.getAttribute('data-rank'), getComputedStyle(node).animationDelay,
  ]));
  expect(delays).toEqual([['2', '0.11s'], ['1', '0.22s'], ['3', '0s']]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(slots.first()).toHaveCSS('animation-name', 'none');
  await expect(page.locator('[aria-label="Rank 1"]').first()).toHaveCSS('animation-name', 'none');
  await page.getByRole('tab', { name: /Benches/ }).click();
  await expect(page.locator('[role="tabpanel"][aria-hidden="true"]')).toBeHidden();
  await expect(slots).toHaveCount(3);
  await expect(slots.nth(1)).toContainText('Bench 1');
  await expect(slots.nth(1)).toHaveCSS('animation-name', 'none');
});

test('New ticket keeps fields inset and multi-select prompts centered on desktop and mobile', async ({ page }) => {
  await attachApiMocks(page, 'dark');
  await page.route('**/api/service-desk/labels/options**', (route) =>
    route.fulfill({ json: { data: [{ id: 4, name: 'microscope' }] } }),
  );
  await page.goto('/service-desk');
  await page.getByRole('button', { name: /New ticket$/ }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New ticket', exact: true });
  await expect(dialog.locator('#subject')).toBeFocused();
  const prompts = dialog.locator('.lm-ui-select-multiple .lm-ui-select-placeholder');
  await expect(prompts).toHaveCount(2);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 720 });
    const inset = await dialog.evaluate((el) => {
      const frame = el.getBoundingClientRect();
      const field = el.querySelector('#subject')!.closest('.ui-field')!.getBoundingClientRect();
      return Math.min(field.left - frame.left, frame.right - field.right);
    });
    expect(inset).toBeGreaterThanOrEqual(width === 390 ? 16 : 24);
    for (const prompt of await prompts.all()) {
      const offset = await prompt.evaluate((el) => {
        const control = el.closest('.lm-ui-select')!.getBoundingClientRect();
        const text = el.getBoundingClientRect();
        return Math.abs(text.top + text.height / 2 - control.top - control.height / 2);
      });
      expect(offset).toBeLessThan(2);
    }
    await expect(dialog.getByRole('button', { name: 'Submit ticket' })).toBeInViewport();
  }
  await dialog.getByRole('button', { name: 'Submit ticket' }).click();
  await expect(dialog.getByText('Please enter a ticket subject')).toBeVisible();
  // Labels are picked from the ones admins manage; they are searched on the server.
  const labels = dialog.getByRole('combobox', { name: 'Labels' });
  await labels.click();
  await labels.pressSequentially('micro');
  await page.getByTitle('microscope').click();
  await expect(dialog.locator('.lm-ui-select-selection-item-content').filter({ hasText: 'microscope' })).toBeVisible();
});
