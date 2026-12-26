// A request that failed must never read as "there is nothing here": people act on an empty list (create a duplicate,
// book a bench that is taken). Each page says what did not load and offers a retry.
import { expect, test, type Page, type Route } from '@playwright/test';
import { MOCK_DASHBOARD, setupAuthenticatedSession } from './support/mocks';

const PERMISSIONS = [
  'dashboard.read', 'bench_booking.manage_own', 'lab_operations.manage', 'finance.manage', 'five_s_audit.conduct',
  'five_s_audit.manage', 'procurement.receive',
];
const serverError = (route: Route) => route.fulfill({ status: 500, json: { error: { message: 'Internal error' } } });

/** Every Labs request fails until `recover` is called. */
async function failLabs(page: Page) {
  let failing = true;
  await page.route('**/api/labs/**', (route) => (failing ? serverError(route) : route.fallback()));
  return { recover: () => { failing = false; } };
}

const REGISTERS = [
  { path: '/spaces/room', error: 'Unable to load rooms', empty: 'No rooms registered' },
  { path: '/spaces/station', error: 'Unable to load stations', empty: 'No stations registered' },
  { path: '/spaces/bench', error: 'Unable to load benches', empty: 'No benches registered' },
  { path: '/lab-equipment/license', error: 'Unable to load licenses', empty: 'No licenses registered' },
  { path: '/lab-equipment/sample', error: 'Unable to load devices', empty: 'No devices registered' },
  { path: '/my-bookings', error: 'Unable to load your bookings', empty: 'No bookings yet' },
  { path: '/expenses', error: 'Unable to load the expenses', empty: 'No expenses yet' },
  { path: '/five-s', error: 'Unable to load the places', empty: 'No 5S audits yet' },
  { path: '/five-s/fixes', error: 'Unable to load the fixes', empty: 'No fixes for you' },
  { path: '/five-s/schedules', error: 'Unable to load the schedules', empty: 'No schedules yet' },
  { path: '/five-s/checklists', error: 'Unable to load the checklists', empty: 'No checklists yet' },
  { path: '/telemetry/profiles', error: 'Unable to load the device profiles', empty: 'No device profiles yet' },
  { path: '/leaderboard', error: 'Unable to load the leaderboard', empty: 'No data for the selected period' },
];

for (const { path, error, empty } of REGISTERS) {
  test(`${path} reports a failed load and recovers`, async ({ page }) => {
    await setupAuthenticatedSession(page, { permissions: PERMISSIONS });
    const labs = await failLabs(page);
    await page.goto(path);
    const alert = page.getByRole('alert').filter({ hasText: error });
    await expect(alert).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(empty)).toHaveCount(0);

    labs.recover();
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(alert).toHaveCount(0);
  });
}

test('mapping totals are dashes, not zeros, when nothing loaded', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: PERMISSIONS });
  await failLabs(page);
  await page.goto('/spaces/mapping');
  await expect(page.getByText('Unable to load resource mapping')).toBeVisible();
  await expect(page.getByText('No benches yet.')).toHaveCount(0);
  await expect(page.getByLabel('Mapping summary').getByText('0', { exact: true })).toHaveCount(0);
});

test.describe('booking calendar', () => {
  async function openCalendar(page: Page, answer: { bookings?: number; downtimes?: number }) {
    const downtimeStates: (string | null)[] = [];
    await setupAuthenticatedSession(page, { permissions: ['dashboard.read', 'bench_booking.manage_own'] });
    await page.route('**/api/labs/bench-bookings?**', (route) =>
      answer.bookings ? route.fulfill({ status: answer.bookings, json: {} }) : route.fallback());
    await page.route('**/api/labs/downtimes?**', (route) => {
      downtimeStates.push(new URL(route.request().url()).searchParams.get('state'));
      return answer.downtimes ? route.fulfill({ status: answer.downtimes, json: {} }) : route.fallback();
    });
    await page.route(/\/api\/labs\/benches\/101$/, (route) =>
      route.fulfill({ json: { data: { id: 101, sku: 'BCH-ADAS-01', name: 'ADAS HIL Bench 01' } } }));
    // The filter drops a linked bench the server does not offer, so it has to be among the choices.
    await page.route('**/api/labs/benches/booking-choices**', (route) =>
      route.fulfill({ json: { data: [{ id: 101, sku: 'BCH-ADAS-01', name: 'ADAS HIL Bench 01', computers: [] }] } }));
    await page.goto('/booking-calendar?bench_ids=101');
    await expect(page.getByRole('heading', { level: 1, name: 'Booking calendar' })).toBeVisible();
    return { downtimeStates };
  }

  test('says the schedule is incomplete when bookings fail', async ({ page }) => {
    await openCalendar(page, { bookings: 500 });
    const alert = page.getByRole('alert').filter({ hasText: 'Unable to load the full schedule' });
    await expect(alert).toContainText('an empty slot is not necessarily free');
    await expect(alert.getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('tells a member that downtime is not shown, without an error', async ({ page }) => {
    await openCalendar(page, { downtimes: 403 });
    await expect(page.getByText('Maintenance and other downtime are not shown here.')).toBeVisible();
    await expect(page.getByText('Unable to load the full schedule')).toHaveCount(0);
  });

  test('asks only for downtime that can still block a booking', async ({ page }) => {
    const { downtimeStates } = await openCalendar(page, {});
    await expect.poll(() => [...new Set(downtimeStates)].sort()).toEqual(['current', 'scheduled']);
    await expect(page.getByText('Unable to load the full schedule')).toHaveCount(0);
  });
});

test.describe('dashboard', () => {
  test('keeps the benches on screen when a refresh fails', async ({ page }) => {
    await setupAuthenticatedSession(page);
    let failing = false;
    await page.route('**/api/labs/dashboard?**', (route) =>
      failing ? serverError(route) : route.fulfill({ json: MOCK_DASHBOARD }));
    await page.goto('/dashboard');
    await expect(page.getByText('ADAS HIL Bench 01')).toBeVisible();

    failing = true;
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.getByText('Unable to refresh dashboard data')).toBeVisible();
    await expect(page.getByText('ADAS HIL Bench 01')).toBeVisible();
  });

  test('offers a retry when nothing could be loaded', async ({ page }) => {
    await setupAuthenticatedSession(page);
    const labs = await failLabs(page);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Service temporarily unavailable' })).toBeVisible();
    labs.recover();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('ADAS HIL Bench 01')).toBeVisible();
  });
});
