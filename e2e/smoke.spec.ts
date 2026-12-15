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
        { value: 'key_booking.manage_own', label: 'Reserve keys' },
        { value: 'lab_operations.manage', label: 'Manage lab operations' },
        { value: 'finance.manage', label: 'Manage finance' },
        { value: 'service_desk.handle', label: 'Handle tickets' },
        { value: 'service_desk.administer', label: 'Administer service desk' },
      ],
    },
  },
};

const MOCK_SUMMARY = {
  data: {
    total_benches: 18,
    activity_distribution: {
      free: 8,
      active: 5,
      inactive: 2,
      maintaining: 2,
      offline: 1,
    },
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
      licenses: [{ id: 21, sku: 'LIC-01', name: 'CANoe Pro' }],
    },
    {
      id: 102,
      sku: 'BCH-ADAS-02',
      name: 'ADAS HIL Bench 02',
      bench_group: { id: 1, name: 'ADAS Validation' },
      computing: {
        name: 'PC-ADAS-02',
        ip_address: '10.42.18.102',
        activity_status: 'active',
        remote_user: 'm.patel',
        remote_user_display_name: 'Maya Patel',
      },
      is_favorite: false,
      current_booking: {
        id: 501,
        starts_at: new Date(Date.now() - 30 * 60_000).toISOString(),
        ends_at: new Date(Date.now() + 90 * 60_000).toISOString(),
        user: { id: 9, username: 'm.patel', display_name: 'Maya Patel' },
      },
      samples: [{ id: 12, sku: 'SMP-02', name: 'LiDAR Unit B' }],
      licenses: [],
    },
    {
      id: 103,
      sku: 'BCH-EMC-01',
      name: 'EMC Chamber Rig',
      bench_group: { id: 2, name: 'Power Electronics' },
      computing: {
        name: 'PC-EMC-01',
        ip_address: '10.42.19.44',
        activity_status: 'maintaining',
        remote_user: null,
        remote_user_display_name: null,
      },
      is_favorite: false,
      current_booking: null,
      samples: [],
      licenses: [],
    },
  ],
  meta: { pagination: { count: 3, page: 1, page_size: 10 } },
};

const MOCK_EQUIPMENT_SUMMARY = {
  data: {
    total_count: 14,
    unknown_status_count: 0,
    statuses: [
      { status: { value: 'in_use', label: 'In use' }, resource_count: 8 },
      { status: { value: 'available', label: 'Available' }, resource_count: 4 },
      { status: { value: 'under_maintenance', label: 'Under maintenance' }, resource_count: 2 },
    ],
  },
};

const MOCK_EQUIPMENT_LIST = {
  data: [
    {
      id: 201,
      sku: 'CMP-0041',
      name: 'PC-ADAS-01',
      serial_number: 'SN-2025-8841',
      category: { id: 1, key: 'computing', name: 'Computing' },
      kind: { id: 10, name: 'Workstation' },
      type: { id: 20, name: 'Tower PC' },
      manufacturer: { id: 30, name: 'Dell' },
      product_model: { id: 40, name: 'Precision 7960' },
      display_status: { value: 'in_use', label: 'In use' },
      lifecycle_state: { value: 'active', label: 'Active' },
      condition_state: { value: 'operational', label: 'Operational' },
      owner: { id: 7, username: 'alex.chen', display_name: 'Alex Chen' },
      department: { id: 1, name: 'ADAS Validation' },
      group: { id: 1, name: 'HIL Core' },
      placement: {
        target_type: { value: 'bench', label: 'Bench' },
        room: { id: 1, name: 'Lab A102' },
        station: { id: 2, name: 'Station North' },
        bench: { id: 101, name: 'ADAS HIL Bench 01' },
      },
      computing: {
        hostname: 'pc-adas-01.lab.local',
        ip_address: '10.42.18.101',
        os_name: 'Windows 11 Enterprise',
      },
      metadata: {},
    },
    {
      id: 202,
      sku: 'CMP-0042',
      name: 'PC-ADAS-02',
      serial_number: 'SN-2025-8842',
      category: { id: 1, key: 'computing', name: 'Computing' },
      kind: { id: 10, name: 'Workstation' },
      type: { id: 20, name: 'Rack Server' },
      manufacturer: { id: 31, name: 'HP' },
      product_model: { id: 41, name: 'Z8 Fury G5' },
      display_status: { value: 'available', label: 'Available' },
      lifecycle_state: { value: 'active', label: 'Active' },
      condition_state: { value: 'operational', label: 'Operational' },
      owner: { id: 9, username: 'm.patel', display_name: 'Maya Patel' },
      department: { id: 1, name: 'ADAS Validation' },
      group: { id: 1, name: 'HIL Core' },
      placement: {
        target_type: { value: 'bench', label: 'Bench' },
        room: { id: 1, name: 'Lab A102' },
        station: { id: 2, name: 'Station North' },
        bench: { id: 102, name: 'ADAS HIL Bench 02' },
      },
      computing: {
        hostname: 'pc-adas-02.lab.local',
        ip_address: '10.42.18.102',
        os_name: 'Ubuntu 24.04 LTS',
      },
      metadata: {},
    },
  ],
  meta: { pagination: { count: 2, page: 1, page_size: 20 } },
};

async function setupAuthenticatedSession(page: Page, options: {
  failDashboard?: boolean;
  failTelemetry?: boolean;
  denyOperations?: boolean;
  /** Replace the signed-in user's Labs permissions. */
  permissions?: string[];
  theme?: 'light' | 'dark';
} = {}) {
  const theme = options.theme ?? 'light';
  await page.addInitScript((initialTheme) => {
    window.localStorage.setItem('lm:hasSession', '1');
    window.localStorage.setItem('labmango:theme', initialTheme);
    window.localStorage.setItem('labmango:season', 'off');
    window.sessionStorage.setItem('lm:csrf_token', 'test-csrf-token');
  }, theme);

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path.endsWith('/api/csrf-token')) {
      return route.fulfill({ json: { data: { csrf_token: 'test-csrf-token' } } });
    }
    if (path.endsWith('/api/refresh-token')) {
      return route.fulfill({ json: { data: { access: 'mock-access-token' } } });
    }
    if (path.endsWith('/api/users/me')) {
      const payload = options.permissions
        ? {
            data: {
              ...MOCK_USER.data,
              effective_permissions: { labs: options.permissions.map((value) => ({ value, label: value })) },
            },
          }
        : options.denyOperations
        ? {
            data: {
              ...MOCK_USER.data,
              roles: [{ value: 'member', label: 'Member' }],
              effective_permissions: { labs: [] },
            },
          }
        : MOCK_USER;
      return route.fulfill({ json: payload });
    }
    if (path.endsWith('/api/users')) {
      return route.fulfill({ json: { data: [{ id: 9, username: 'm.patel', display_name: 'Maya Patel', avatar_url: null }] } });
    }
    if (path.endsWith('/api/labs/dashboard/summary')) {
      if (options.failDashboard) return route.abort('failed');
      return route.fulfill({ json: MOCK_SUMMARY });
    }
    if (path.endsWith('/api/labs/dashboard')) {
      if (options.failDashboard) return route.abort('failed');
      return route.fulfill({ json: MOCK_DASHBOARD });
    }
    if (path.endsWith('/api/labs/bench-groups')) {
      return route.fulfill({
        json: { data: [{ id: 1, name: 'ADAS Validation' }, { id: 2, name: 'Power Electronics' }] },
      });
    }
    if (path.includes('/api/labs/telemetry/devices')) {
      if (options.failTelemetry) return route.fulfill({ status: 503, json: { error: { message: 'Telemetry unavailable' } } });
      return route.fulfill({ json: { data: [], meta: { pagination: { count: 0 } } } });
    }
    if (path.endsWith('/api/labs/equipment/reference-data')) {
      return route.fulfill({
        json: {
          data: {
            categories: [{ id: 1, key: 'computing', name: 'Computing', capabilities: [] }],
            kinds: [{ id: 10, name: 'Workstation' }],
            types: [{ id: 20, name: 'Tower PC' }],
            manufacturers: [{ id: 30, name: 'Dell' }, { id: 31, name: 'HP' }],
            product_models: [{ id: 40, name: 'Precision 7960' }],
            owners: [],
            departments: [{ id: 1, name: 'ADAS Validation' }],
            groups: [{ id: 1, name: 'HIL Core' }],
          },
        },
      });
    }
    if (path.endsWith('/api/labs/equipment/categories/1')) {
      return route.fulfill({
        json: { data: { id: 1, key: 'computing', name: 'Computing', capabilities: ['computing'] } },
      });
    }
    if (path.endsWith('/api/labs/equipment/status-summary')) {
      return route.fulfill({ json: MOCK_EQUIPMENT_SUMMARY });
    }
    if (path.endsWith('/api/labs/equipment')) {
      return route.fulfill({ json: MOCK_EQUIPMENT_LIST });
    }
    if (path.endsWith('/api/labs/equipment/filters')) {
      return route.fulfill({ json: { data: {} } });
    }
    return route.fulfill({ json: { data: [], meta: { pagination: { count: 0 } } } });
  });
}

test('dashboard renders with dynamic document title, semantic h1, skip link, and dark mode toggle', async ({ page }) => {
  await setupAuthenticatedSession(page, { theme: 'light' });
  await page.goto('/dashboard');

  await expect(page).toHaveTitle('Dashboard · LabMango');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('ADAS HIL Bench 01')).toBeVisible();
  await expect(page.locator('a[href="#main-content"]')).toHaveText('Skip to main content');

  const themeToggle = page.getByRole('button', { name: /switch to dark mode/i });
  await expect(themeToggle).toBeVisible();
  await themeToggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('equipment inventory preserves Tailwind v4 utility spacing after @layer base fix', async ({ page }) => {
  await setupAuthenticatedSession(page, { theme: 'light' });
  await page.goto('/lab-equipment/computing');

  await expect(page.getByText('PC-ADAS-01')).toBeVisible();
  const searchInput = page.locator('[data-slot="input"]').first();
  await expect(searchInput).toBeVisible();

  const paddingLeft = await searchInput.evaluate((el) => Number.parseFloat(window.getComputedStyle(el).paddingLeft));
  expect(paddingLeft).toBeGreaterThan(0);
});

test('dashboard displays inline retry alert on network failure', async ({ page }) => {
  await setupAuthenticatedSession(page, { failDashboard: true });
  await page.goto('/dashboard');

  await expect(page.getByText('Unable to load dashboard data')).toBeVisible();
});

test('telemetry page displays inline error alert on API failure', async ({ page }) => {
  await setupAuthenticatedSession(page, { failTelemetry: true });
  await page.goto('/telemetry/devices');

  await expect(page).toHaveTitle('Sensors & gateways · LabMango');
  await expect(page.getByText('Unable to load telemetry devices')).toBeVisible();
});

test('access denied page fits inside AppLayout without viewport overflow', async ({ page }) => {
  await setupAuthenticatedSession(page, { denyOperations: true });
  await page.goto('/telemetry/devices');

  await expect(page).toHaveTitle('Access denied · LabMango');
  await expect(page.getByText('Access denied')).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test('sign-in page renders cleanly with no hardcoded example.com help link', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('labmango:theme', 'light');
  });
  await page.route('**/api/**', (route) => route.fulfill({ status: 401, json: { error: { message: 'Unauthenticated' } } }));
  await page.goto('/login');

  await expect(page).toHaveTitle('Sign in · LabMango');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('a[href*="example.com"]')).toHaveCount(0);
});

type KeyMock = { board: Record<string, unknown>; manager: boolean; writes: { url: string; body: unknown; key: string | null }[] };

const KEY_POLICY = {
  min_duration_minutes: 15, max_duration_minutes: 4320, max_horizon_days: 30, max_active_bookings: 5,
  max_walk_in_minutes: 1440, early_pickup_minutes: 15, overdue_hold_minutes: 60,
};

async function mockKeyApi(page: Page, mock: KeyMock) {
  const board = { room: null, generated_at: new Date().toISOString(), window_ends_at: new Date().toISOString(), ...mock.board };
  await page.route(/\/api\/labs\/key-/, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST') {
      mock.writes.push({ url: path, body: request.postDataJSON(), key: request.headers()['idempotency-key'] ?? null });
      return route.fulfill({ status: 201, json: { data: { id: 900 } } });
    }
    if (path.endsWith('/key-lockers')) {
      const { id, name, location } = board as { id: number; name: string; location: string };
      return route.fulfill({ json: { data: [{ id, name, location, room: null, slot_count: 0, key_count: 0 }] } });
    }
    if (/\/key-lockers\/\d+$/.test(path)) return route.fulfill({ json: { data: board } });
    if (path.endsWith('/key-bookings/policy')) return route.fulfill({ json: { data: { ...KEY_POLICY, can_manage: mock.manager } } });
    return route.fulfill({ json: { data: [] } });
  });
}

const MEMBER_KEYS = ['dashboard.read', 'bench_booking.manage_own', 'key_booking.manage_own'];

test('key reservations show conflicts and support mobile selection', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: MEMBER_KEYS });
  await page.route("**/src/**", route => route.continue());
  const key = { is_enabled: true, category: 'Rack', loan: null, bookings: [] };
  const busy = { id: 31, starts_at: new Date(Date.now() - 60000).toISOString(),
    ends_at: new Date(Date.now() + 7200000).toISOString(), is_mine: false, owner_name: '', is_collected: false };
  const mock: KeyMock = { manager: false, writes: [], board: { id: 1, name: 'KL-01', location: 'Lab', slots: [
    { id: 4, number: 1, key: { ...key, id: 14, name: 'Network rack', code: 'N01', bookings: [busy] } },
    { id: 5, number: 2, key: { ...key, id: 15, name: 'Server rack', code: 'S02' } },
  ] } };
  await mockKeyApi(page, mock);
  await page.goto('/keys');
  const confirm = page.getByRole('button', { name: 'Confirm booking' });
  await expect(confirm).toBeDisabled({ timeout: 25000 });
  await expect(page.getByText(/Overlaps a reservation/)).toBeVisible();
  await page.getByRole('button', { name: /Use next opening/ }).click();
  await expect(confirm).toBeEnabled();
  await page.getByRole('button', { name: 'Start soon' }).click();
  await expect(confirm).toBeDisabled();
  const timeline = page.getByRole('slider', { name: 'Booking start on timeline' });
  await timeline.press('Home');
  await timeline.press('ArrowRight');
  await expect(timeline).toHaveAttribute('aria-valuetext', '00:15');
  await expect(page.getByText('Locker operations')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByPlaceholder('Search keys or slots').fill('S02');
  await page.getByRole('button', { name: /Server rack/ }).click();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByText('Booking confirmed')).toBeVisible();
  expect(mock.writes).toEqual([
    expect.objectContaining({ url: '/api/labs/key-bookings', body: expect.objectContaining({ key_id: 15 }) }),
  ]);
  expect(mock.writes[0].key).toMatch(/^[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'All keys' }).click();
  await expect(page.getByPlaceholder('Search keys or slots')).toBeVisible();
});

test('key management is hidden without the key booking permission', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: ['dashboard.read'] });
  await page.goto('/keys');
  await expect(page).toHaveTitle('Access denied · LabMango');
});

test('physical locker keeps fixed positions and opens the corresponding slot', async ({ page }) => {
  await setupAuthenticatedSession(page);
  await page.route('**/src/**', route => route.continue());
  const slots = Array.from({ length: 20 }, (_, i) => ({
    id: 40 + i, number: i + 1,
    key: i === 19 ? null : {
      id: 140 + i, name: 'Cabinet ' + (i + 1), code: 'C' + i, is_enabled: true,
      category: 'Cabinet', bookings: [],
      loan: i === 3 ? {
        id: 91, holder_name: 'Alex', is_mine: false, is_overdue: true, booking_id: null,
        checked_out_at: new Date(Date.now() - 7200000).toISOString(),
        due_at: new Date(Date.now() - 3600000).toISOString(),
      } : null,
    },
  }));
  const mock: KeyMock = { manager: true, writes: [], board: { id: 7, name: 'KL-01', location: 'Lab', slots } };
  await mockKeyApi(page, mock);
  await page.goto('/keys');
  await page.getByPlaceholder('Search keys or slots').fill('Cabinet 5');
  const locker = page.getByRole('button', { name: 'Locker', exact: true });
  await locker.click();
  const cabinet = page.getByRole('group', { name: 'KL-01 locker layout' });
  await expect(cabinet.getByRole('button')).toHaveCount(20);
  await expect(cabinet.locator('.kl-rail')).toHaveCount(4);
  const late = cabinet.getByRole('button', { name: /Slot 04 .* Overdue/ });
  // A late key is not hanging in its slot: no key graphic, a LATE marker instead.
  await expect(late.locator('svg.kl-key')).toHaveCount(0);
  await expect(late.locator('.kl-empty')).toHaveText('LATE');
  await late.click();
  await expect(page.getByRole('button', { name: 'Record return' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark lost' })).toBeVisible();
  await page.getByRole('button', { name: 'Record return' }).click();
  await expect(page.getByText('Return recorded')).toBeVisible();
  expect(mock.writes.map(({ url }) => url)).toEqual(['/api/labs/key-loans/91/actions/return']);
  await page.getByText('5 per row', {exact:true}).click();
  await page.getByText('10 per row', {exact:true}).click();
  await expect(cabinet.locator('.kl-rail')).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText('Back to locker').click();
  await cabinet.getByRole('button', { name: /Slot 20 .* Unassigned/ }).click();
  await expect(page.getByRole('button', { name: 'Assign present key' })).toBeVisible();
  await page.getByText('Back to locker').click();
  await page.getByRole('button', { name: 'Keys', exact: true }).click();
  await locker.click();
  await expect(cabinet.locator('.kl-rail')).toHaveCount(2);
});
