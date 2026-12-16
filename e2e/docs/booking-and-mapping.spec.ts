import { expect, test, type Locator } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from '../support/mocks';

test.use({ viewport: { width: 1600, height: 880 }, timezoneId: 'UTC' });

const bench = { id: 101, sku: 'BN-001', name: 'Test Bench 001' };
const computer = { id: 201, name: 'Computing Unit 001', sku: 'EQ-CMP-001' };
const colleague = { id: 9, username: 'm.patel', display_name: 'Maya Patel' };
const owner = MOCK_USER.data;
const slot = (day: number, start: string, end: string, name: string, creator: typeof colleague) => ({
  bench, creator, project: { name }, status: 'reserved',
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
    await setupAuthenticatedSession(page, { theme, permissions: ['bench_booking.manage_own', 'bench_booking.manage_any'] });
    await page.clock.setFixedTime(new Date('2026-12-16T10:00:00Z'));
    await page.route(/dicebear\.com/, route => route.abort()); // use the built-in initials
    await page.route('**/labs/benches/booking-choices*', route => route.fulfill({ json: { data: [{ ...bench, computers: [computer] }] } }));
    await page.route('**/labs/benches/101', route => route.fulfill({ json: { data: bench } }));
    await page.route('**/labs/bench-bookings?*', route => route.fulfill({ json: { data: bookings } }));
    await page.goto('/booking-calendar?bench_ids=101');
    await expect(page.locator('.lm-event-mine')).toHaveCount(5);
    await expect(page.locator('.lm-event-other')).toHaveCount(5);
    await expect(page.getByRole('group', { name: 'Booking owner' })).toBeVisible();
    await capture(page.locator('.ant-card').filter({ has: page.locator('.fc') }), `booking-calendar-${theme}`);
  });

  test(`bench mapping (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme });
    const data = {
      rooms: [{ id: 1, sku: 'RM-001', name: 'Lab Room 001' }],
      room_slots: [{ id: 1, room_id: 1, slot_code: 'R1C1' }],
      stations: [{ id: 1, sku: 'ST-001', name: 'Test Station 001', room_id: 1, slot_id: 1 }],
      station_slots: [1, 2].map(id => ({ id, station_id: 1, slot_code: `SLOT-${id}` })),
      benches: [
        { ...bench, station_slot_id: 1 },
        { id: 102, sku: 'BN-002', name: 'Test Bench 002', station_slot_id: 2 },
        { id: 103, sku: 'BN-003', name: 'Test Bench 003' },
      ],
      equipment: [{ ...computer, bench_id: 101, category: { id: 1, name: 'Computing' } }],
    };
    const summary = { benches: 3, fully_mapped: 1, needs_equipment: 1, needs_placement: 1, equipment: 1 };
    await page.route('**/labs/resource-mappings?*', route => route.fulfill({
      json: { data, meta: { pagination: { count: 3 }, summary } },
    }));
    await page.goto('/spaces/mapping');
    await expect(page.getByText('No station', { exact: true })).toBeVisible();
    await expect(page.getByText('Fully mapped', { exact: true })).toHaveCount(0);
    await capture(page.locator('.ant-card').filter({ has: page.locator('.ant-table') }), `mapping-table-${theme}`);
    await page.getByText('Diagram', { exact: true }).click();
    await expect(page.getByText('Fully mapped', { exact: true })).toHaveCount(0);
    await capture(page.locator('section').filter({ has: page.locator('a[data-tone="lab"]') }).first(), `mapping-room-${theme}`);
  });
}
