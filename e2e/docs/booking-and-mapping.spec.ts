import { expect, test, type Locator } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from '../support/mocks';

test.use({ viewport: { width: 1600, height: 880 }, timezoneId: 'UTC' });

const bench = { id: 101, sku: 'BN-001', name: 'Test Bench 001' };
const computer = { id: 201, name: 'Computing Unit 001', sku: 'EQ-CMP-001' };
const colleague = { id: 9, username: 'm.patel', display_name: 'Maya Patel' };
const owner = MOCK_USER.data;
const slot = (day: number, start: string, end: string, name: string, creator: typeof colleague) => ({
  bench,
  creator,
  project: { name },
  status: 'reserved',
  starts_at: `2026-12-${day}T${start}:00`,
  ends_at: `2026-12-${day}T${end}:00`,
});

const bookings = [
  slot(14, '09:00', '11:00', 'Sensor validation', colleague),
  slot(14, '13:30', '15:30', 'Firmware review', owner),
  slot(15, '11:00', '13:00', 'Power cycling', owner),
  slot(15, '15:00', '15:30', 'Setup', colleague),
  slot(16, '10:30', '12:30', 'Calibration', owner),
  slot(16, '13:30', '16:00', 'Reliability test', colleague),
  slot(17, '09:30', '10:00', 'Diagnostics', owner),
  slot(17, '11:30', '14:00', 'Thermal testing', colleague),
  slot(18, '09:00', '11:30', 'Network checks', colleague),
  slot(18, '14:30', '16:30', 'Regression tests', owner),
].map((booking, i) => ({ ...booking, id: i + 1 }));

async function capture(element: Locator, name: string) {
  await element.page().evaluate(() => document.fonts.ready);
  await element.screenshot({ path: `docs/screenshots/${name}.png`, animations: 'disabled' });
}

for (const theme of ['light', 'dark'] as const) {
  test(`booking ownership (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, {
      theme,
      permissions: ['bench_booking.manage_own', 'bench_booking.manage_any'],
    });
    await page.clock.setFixedTime(new Date('2026-12-16T10:00:00Z'));
    await page.route(/dicebear\.com/, (route) => route.abort()); // use the built-in initials
    await page.route('**/labs/benches/booking-choices*', (route) =>
      route.fulfill({ json: { data: [{ ...bench, computers: [computer] }] } }),
    );
    await page.route('**/labs/benches/101', (route) => route.fulfill({ json: { data: bench } }));
    await page.route('**/labs/bench-bookings?*', (route) => route.fulfill({ json: { data: bookings } }));
    await page.goto('/booking-calendar?bench_ids=101');
    await expect(page.locator('.lm-event-mine')).toHaveCount(5);
    await expect(page.locator('.lm-event-other')).toHaveCount(5);
    await expect(page.getByRole('group', { name: 'Booking owner' })).toBeVisible();
    await capture(
      page.locator('.lm-ui-card').filter({ has: page.locator('.fc') }),
      `booking-calendar-${theme}`,
    );
    await page.getByRole('button', { name: 'Calendar settings' }).click();
    await page.getByText(/Show weekends/).click();
    await expect(page.locator('.fc-timegrid-col[data-date]')).toHaveCount(5);
    await page.getByRole('button', { name: 'Calendar settings' }).click();
    await page.getByRole('button', { name: 'Others', exact: true }).click();
    await expect(page.locator('.lm-event-mine')).toHaveCount(0);
  });

  test(`day split by bench (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme, permissions: ['bench_booking.manage_own'] });
    await page.clock.setFixedTime(new Date('2026-12-16T10:00:00Z'));
    await page.route(/dicebear\.com/, (route) => route.abort());
    const benches = [1, 2, 3].map((n) => ({
      id: 100 + n,
      sku: 'BN-00' + n,
      name: 'Test Bench 00' + n,
      computers: [computer],
    }));
    const entries = [
      bookings.slice(4, 6),
      [
        slot(16, '09:00', '11:00', 'Sensor validation', colleague),
        slot(16, '15:00', '17:00', 'Power cycling', owner),
      ],
      [slot(16, '11:30', '14:00', 'Thermal testing', colleague), slot(16, '16:00', '16:30', 'Setup', owner)],
    ];
    await page.route('**/labs/benches/booking-choices*', (route) =>
      route.fulfill({ json: { data: benches } }),
    );
    for (const item of benches) {
      await page.route('**/labs/benches/' + item.id, (route) => route.fulfill({ json: { data: item } }));
    }
    await page.route('**/labs/bench-bookings?*', (route) => {
      const index = Number(new URL(route.request().url()).searchParams.get('bench_id')) - 101;
      const data = (entries[index] ?? []).map((b, i) => ({
        ...b,
        id: 10 * index + i + 1,
        bench: benches[index],
      }));
      return route.fulfill({ json: { data } });
    });
    await page.goto('/booking-calendar?bench_ids=101,102,103');
    await page.getByText('Week', { exact: true }).click();
    // A day header in Week opens that date split by bench.
    await page.locator('.fc-col-header-cell[data-date="2026-12-16"] a').click();
    await expect(page.locator('.fc-timeGridDay-view')).toHaveCount(3);
    await page.getByRole('button', { name: 'Calendar settings' }).click();
    await page.getByText(/Working hours/).click();
    await page.getByRole('button', { name: 'Calendar settings' }).click();
    await page.getByRole('button', { name: 'Availability' }).click();
    const grids = page.locator('.fc-timeGridDay-view');
    await expect(grids).toHaveCount(3);
    await expect(grids.nth(1)).toContainText('Sensor validation');
    await expect(grids.nth(2).locator('.lm-opening').first()).toBeVisible();
    await capture(page.locator('.lm-ui-card').filter({ has: page.locator('.fc') }), `resource-day-${theme}`);
    await page.getByRole('button', { name: 'Mine', exact: true }).click();
    await expect(page.locator('.lm-event-other')).toHaveCount(0);
    await page.getByRole('button', { name: 'Next date range' }).click();
    await expect(page.locator('.fc-timegrid-col[data-date="2026-12-17"]')).toHaveCount(3);
    await page.reload();
    await expect(grids).toHaveCount(3);
    await expect(grids.nth(1).locator('[data-time="07:00:00"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Mine', exact: true }).click();
    const lane = grids.nth(1).locator('.fc-timegrid-slot-lane[data-time="10:00:00"]');
    const box = (await lane.boundingBox())!;
    await page.mouse.move(box.x + 50, box.y + 6);
    await page.mouse.down();
    await page.mouse.move(box.x + 50, box.y + box.height + 6, { steps: 8 });
    await page.mouse.up();
    const modal = page.getByRole('dialog');
    await expect(modal).toContainText('BN-002');
    await expect(modal).toContainText('Already booked');
    await capture(modal, `booking-conflict-${theme}`);
    await modal.getByText('11:00 - 12:00').click();
    await expect(modal).not.toContainText('Already booked');
    await modal.getByRole('button', { name: '+30 min' }).click();
    await expect(modal).toContainText('Booking duration: 30 minutes');
    await expect(modal.getByRole('button', { name: '+30 min' })).toHaveAttribute('aria-pressed', 'true');
  });

  test(`bench mapping (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme });
    const data = {
      rooms: [{ id: 1, sku: 'RM-001', name: 'Lab Room 001' }],
      room_slots: [{ id: 1, room_id: 1, slot_code: 'R1C1' }],
      stations: [{ id: 1, sku: 'ST-001', name: 'Test Station 001', room_id: 1, slot_id: 1 }],
      station_slots: [1, 2].map((id) => ({ id, station_id: 1, slot_code: `SLOT-${id}` })),
      benches: [
        { ...bench, station_slot_id: 1 },
        { id: 102, sku: 'BN-002', name: 'Test Bench 002', station_slot_id: 2 },
        { id: 103, sku: 'BN-003', name: 'Test Bench 003' },
      ],
      equipment: [{ ...computer, bench_id: 101, category: { id: 1, name: 'Computing' } }],
    };
    const summary = { benches: 3, fully_mapped: 1, needs_equipment: 1, needs_placement: 1, equipment: 1 };
    await page.route('**/labs/resource-mappings?*', (route) =>
      route.fulfill({
        json: { data, meta: { pagination: { count: 3 }, summary } },
      }),
    );
    await page.goto('/spaces/mapping');
    await expect(page.getByText('No station', { exact: true })).toBeVisible();
    await expect(page.getByText('Fully mapped', { exact: true })).toHaveCount(0);
    await capture(
      page.locator('.lm-ui-card').filter({ has: page.locator('.lm-ui-table') }),
      `mapping-table-${theme}`,
    );
    await page.getByText('Diagram', { exact: true }).click();
    await expect(page.getByText('Fully mapped', { exact: true })).toHaveCount(0);
    await capture(
      page
        .locator('section')
        .filter({ has: page.locator('a[data-tone="lab"]') })
        .first(),
      `mapping-room-${theme}`,
    );
  });
}

test('incomplete booking data suppresses open time and focus reveals event details', async ({ page }) => {
  await setupAuthenticatedSession(page, { theme: 'dark', permissions: ['bench_booking.manage_own'] });
  await page.clock.setFixedTime(new Date('2026-12-16T10:00:00Z'));
  await page.route(/dicebear\.com/, (route) => route.abort());
  await page.route('**/labs/benches/booking-choices*', (route) =>
    route.fulfill({ json: { data: [{ ...bench, computers: [computer] }] } }),
  );
  await page.route('**/labs/benches/101', (route) => route.fulfill({ json: { data: bench } }));
  await page.route('**/labs/bench-bookings?*', (route) =>
    route.fulfill({ json: { data: bookings, meta: { pagination: { count: 110 } } } }),
  );
  await page.goto('/booking-calendar?bench_ids=101');
  await expect(page.locator('.lm-event-mine')).toHaveCount(5);
  await page.getByRole('button', { name: 'Availability' }).click();
  await expect(page.getByText(/Availability unconfirmed/)).toBeVisible();
  await expect(page.locator('.lm-opening')).toHaveCount(0);
  await page.locator('[tabindex="0"][aria-label*="Calibration"]').first().focus();
  await expect(page.locator('.lm-ui-popover:visible')).toContainText('Calibration');
  await page.setViewportSize({ width: 390, height: 850 });
  await expect(page.locator('.fc-listWeek-view')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
