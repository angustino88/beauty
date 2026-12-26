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
  const inTwoHours = () => new Date(Date.now() + 2 * 3_600_000).toISOString();
  const DOWNTIME = {
    id: 7,
    bench_ids: [101],
    scope: { value: 'station', label: 'Station' },
    condition: { value: 'in_maintenance', label: 'In maintenance' },
    reason: { value: 'calibration', label: 'Calibration' },
    booking_access: { value: 'closed', label: 'Closed to all bookings' },
    starts_at: new Date(Date.now() - 3_600_000).toISOString(),
    ends_at: null as string | null,
  };

  async function openCalendar(page: Page, answer: {
    bookings?: number; downtimes?: number; windows?: unknown[]; truncated?: boolean; permissions?: string[];
  }) {
    const asked: URLSearchParams[] = [];
    const registerReads: string[] = [];
    await setupAuthenticatedSession(page, {
      permissions: ['dashboard.read', 'bench_booking.manage_own', ...(answer.permissions ?? [])],
    });
    await page.route('**/api/labs/bench-bookings?**', (route) =>
      answer.bookings ? route.fulfill({ status: answer.bookings, json: {} }) : route.fallback());
    await page.route('**/api/labs/benches/downtimes?**', (route) => {
      asked.push(new URL(route.request().url()).searchParams);
      return answer.downtimes
        ? route.fulfill({ status: answer.downtimes, json: {} })
        : route.fulfill({ json: { data: { is_truncated: answer.truncated ?? false, downtimes: answer.windows ?? [] } } });
    });
    await page.route(/\/api\/labs\/downtimes/, (route) => {
      registerReads.push(route.request().url());
      return route.fulfill({ json: { data: {
        ...DOWNTIME, resource: { type: 'station', id: 3 }, state: { value: 'current', label: 'Current' }, notes: 'Waiting for a probe',
      } } });
    });
    // The filter drops a linked bench the server does not offer, so it has to be among the choices.
    await page.route('**/api/labs/benches/booking-choices**', (route) =>
      route.fulfill({ json: { data: [{ id: 101, sku: 'BCH-ADAS-01', name: 'ADAS HIL Bench 01', computers: [] }] } }));
    await page.goto('/booking-calendar?bench_ids=101');
    await expect(page.getByRole('heading', { level: 1, name: 'Booking calendar' })).toBeVisible();
    return { asked, registerReads };
  }

  test('says the schedule is incomplete when bookings fail', async ({ page }) => {
    await openCalendar(page, { bookings: 500 });
    const alert = page.getByRole('alert').filter({ hasText: 'Unable to load the full schedule' });
    await expect(alert).toContainText('an empty slot is not necessarily free');
    await expect(alert.getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('says the schedule is incomplete when downtime fails', async ({ page }) => {
    await openCalendar(page, { downtimes: 500 });
    await expect(page.getByText('Unable to load the full schedule')).toBeVisible();
  });

  test('says so when the server left downtime out', async ({ page }) => {
    await openCalendar(page, { truncated: true });
    await expect(page.getByText('Not every booking is shown')).toBeVisible();
  });

  test('shows a member when a bench is down, without the notes', async ({ page }) => {
    const { asked, registerReads } = await openCalendar(page, { windows: [DOWNTIME] });
    const event = page.locator('.lm-event-downtime').first();
    await expect(event).toContainText('In maintenance');
    await event.locator('[tabindex="0"]').first().hover();
    await expect(page.getByText('Whole station')).toBeVisible();
    await expect(page.getByText('Active now')).toBeVisible();
    await expect(page.getByText('Unable to load the full schedule')).toHaveCount(0);

    // One bounded question, with offsets, and nothing a member is refused.
    const [question] = asked;
    expect(question.get('bench_id')).toBe('101');
    expect(question.get('starts_at')).toMatch(/Z$/);
    expect(Date.parse(question.get('ends_at')!)).toBeGreaterThan(Date.parse(question.get('starts_at')!));
    expect(registerReads).toEqual([]);
  });

  test('keeps the details on screen on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openCalendar(page, { windows: [DOWNTIME] });
    await page.locator('.lm-event-downtime [tabindex="0"]').first().focus();
    await expect(page.getByText('Whole station')).toBeInViewport({ ratio: 1 });
    await expect(page.getByText('Active now')).toBeInViewport({ ratio: 1 });
  });

  test('shows a coordinator the notes as well', async ({ page }) => {
    await openCalendar(page, { windows: [{ ...DOWNTIME, ends_at: inTwoHours() }], permissions: ['lab_operations.manage'] });
    await page.locator('.lm-event-downtime [tabindex="0"]').first().hover();
    await expect(page.getByText('Waiting for a probe')).toBeVisible();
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
