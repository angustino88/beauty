import { expect, test } from '@playwright/test';
import { MEMBER_KEYS, mockKeyApi, setupAuthenticatedSession, type KeyMock } from './support/mocks';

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
