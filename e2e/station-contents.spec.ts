import { expect, test } from '@playwright/test';
import { openStation } from './support/rackStation';

// Everything inside a station shows in the room: units on rack benches, and units stored directly in a cabinet or
// standing in a rack with no rack unit. Set DCIM_SCREENSHOT_DIR to save a picture.
const SHOTS = process.env.DCIM_SCREENSHOT_DIR;

const capacity = (rack_units: number | null) => ({
  bench_capacity: null, rack_units, rack_units_used: 0, power_capacity_w: null, power_reserved_w: null, max_load_kg: null,
  network_port_capacity: null,
});
const station = (id: number, name: string, kind: string, rack_units: number | null, storage_items_count: number) => ({
  id, sku: `STN-${id}`, name, slot_id: 10 + id, visual_model_id: null, type: { id, name: `Type ${id}`, kind: { value: kind, label: kind } },
  capacity: capacity(rack_units), rack: [], storage_items_count, conditions: null,
  layout: { width_mm: 800, depth_mm: 800, height_mm: 1900, orientation_degrees: 0 },
});
const unit = (id: number, name: string, extra: Record<string, unknown>) => ({
  id, uid: `e-${id}`, sku: `EQ-${id}`, name, category: { id: 1, name: name.split(' ')[0] }, bench_id: null, bench_assignment: null,
  station_placement: null, visual_model_id: null, footprint_mm: { width: 200, depth: 150 }, ...extra,
});
const stored = (id: number, name: string, station_id: number) =>
  unit(id, name, { station_placement: { station_id, compartment_id: null, position: null } });

const ROOM = {
  rooms: [{ id: 1, sku: 'ROOM-A', name: 'Server Room A', layout_rows: 1, layout_columns: 3, width_m: null, length_m: null }],
  room_slots: [1, 2, 3].map((id) => ({
    id: 10 + id, room_id: 1, row_index: 0, col_index: id - 1, slot_code: `A${id}`, x_mm: null, y_mm: null, width_mm: null,
    depth_mm: null, orientation_degrees: 0,
  })),
  stations: [
    station(1, 'Rack Alpha', 'rack', 24, 1),
    station(2, 'Cabinet Beta', 'cabinet', null, 3),
    station(3, 'Shelf Gamma', 'shelf', null, 1),
  ],
  station_slots: [{ id: 21, station_id: 1, position_index: 0, slot_code: 'P1', label: '', width_mm: null }],
  benches: [{
    id: 501, uid: 'b-501', sku: 'BCH-501', name: 'Rack Bench', setup_location_id: 1, station_slot_id: 21, visual_model_id: null,
    surfaces: [], layout_version: 1, rack: { rack_unit: 10, rack_unit_height: 5, rack_face: { value: 'front', label: 'Front' } },
  }],
  equipment: [
    ...['Scope 1', 'Board 1', 'Supply 1'].map((name, index) => unit(900 + index, name, { bench_id: 501 })),
    stored(910, 'Router spare', 1),
    stored(920, 'Probe kit', 2), stored(921, 'Cable box', 2), stored(922, 'Scope spare', 2),
    stored(930, 'Meter 7', 3),
  ],
  visual_models: [],
};

test('the room lists, finds and draws the equipment stored in its stations', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    // React raises this when the selected station changes quickly; it predates stored equipment in the room.
    if (!error.message.includes("Failed to execute 'removeChild'")) errors.push(error.message);
  });
  await openStation(page, { rackUnits: 24, shelf: false, select: false });
  await page.route('**/api/labs/dashboard/rooms/1/layout**', (route) => route.fulfill({ json: { data: ROOM } }));
  await page.reload();

  const card = (name: string) => page.locator('.dcim-station-card').filter({ hasText: name });
  const storedList = page.getByRole('list', { name: 'Equipment stored at this station' });
  await card('Cabinet Beta').click();
  await expect(storedList.getByRole('listitem')).toHaveText(['Probe kit', 'Cable box', 'Scope spare']);
  await expect(page.getByText('0 benches · 3 devices')).toBeVisible();
  if (SHOTS) {
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `${SHOTS}/station-contents.png` });
  }

  // A rack without storage compartments has no storage inspector, but its loose unit is still listed.
  await page.getByRole('button', { name: 'All stations' }).click();
  await card('Rack Alpha').click();
  await expect(page.getByText('Placed at this station')).toBeVisible();
  await expect(storedList.getByRole('listitem')).toHaveText(['Router spare']);
  await expect(page.getByRole('button', { name: '3D Storage' })).toHaveCount(0);

  // Search finds a stored unit by name.
  await page.keyboard.press('/');
  await page.keyboard.type('meter 7');
  await expect(page.getByText('EQ-930 · in Shelf Gamma')).toBeVisible();
  expect(errors).toEqual([]);
});
