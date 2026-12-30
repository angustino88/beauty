import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { setupAuthenticatedSession } from './mocks';

// Mocked Labs API for one 16 x 50 m hall with 400 racks (20 rows of 20), every rack drawn with the same backend rack
// shell. The same room as docs/dcim/live-seed.py, without a backend.

const MODEL_KEY = 'server-rack-42u-600x1200';
const MODELS = new URL('../fixtures/models/', import.meta.url);
const SPECS = JSON.parse(readFileSync(new URL('specs.json', MODELS), 'utf8')) as Record<
  string,
  { sha256: string; surface: number; storage_spec: Record<string, unknown> }
>;
const ROOM = { id: 9, sku: 'HALL-1', name: 'Large Hall 1', layout_rows: 20, layout_columns: 20, width_m: 16, length_m: 50 };
const NOW = '2026-12-16T09:00:00Z';

export const LARGE_HALL_ROWS = 20;
export const LARGE_HALL_COLUMNS = 20;
export const LARGE_HALL_STATIONS = LARGE_HALL_ROWS * LARGE_HALL_COLUMNS;
/** Reads 34 °C, a warning. */
export const HOT_RACK = 'Rack J10';

const STATIONS = Array.from({ length: LARGE_HALL_STATIONS }, (_, index) => {
  const row = Math.floor(index / LARGE_HALL_COLUMNS);
  const col = index % LARGE_HALL_COLUMNS;
  const code = `${String.fromCharCode(65 + row)}${String(col + 1).padStart(2, '0')}`;
  return { id: 1000 + index, slotId: 5000 + index, name: `Rack ${code}`, code, row, col };
});

function layout(withModel: boolean) {
  return {
    data: {
      rooms: [ROOM],
      room_slots: STATIONS.map((s) => ({
        id: s.slotId, room_id: ROOM.id, row_index: s.row, col_index: s.col, slot_code: s.code,
        x_mm: 2000 + s.col * 600 + 300, y_mm: 1500 + s.row * 2400 + 600, width_mm: 600, depth_mm: 1200,
        orientation_degrees: s.row % 2 === 0 ? 0 : 180, slot_type: 'station', status: 'usable',
      })),
      stations: STATIONS.map((s, index) => ({
        id: s.id, sku: `RK-${s.code}`, name: s.name, slot_id: s.slotId,
        visual_model_id: withModel ? 42 : null,
        type: { id: 3, name: '42U server rack', kind: 'rack', default_rack_units: 42 },
        capacity: {
          bench_capacity: null, rack_units: 42, rack_units_used: 6, power_capacity_w: 8000, power_installed_w: 1300,
          power_reserved_w: null, max_load_kg: 1200, load_installed_kg: 240, network_port_capacity: null,
        },
        rack: [2, 6, 10].map((unit, i) => ({
          equipment_id: 100000 + index * 10 + i, sku: `SRV-${index}-${i}`, name: `Compute node ${i + 1}`, category: 'Server',
          power_draw_w: 450, rack_unit: unit, rack_unit_height: 2, rack_face: 'front',
        })),
        storage_items_count: 0,
        conditions: {
          temperature_c: s.name === HOT_RACK ? 34 : 22, humidity_percent: 45, power_w: 1400, observed_at: NOW, channel_count: 3,
        },
        layout: { width_mm: 600, depth_mm: 1200, height_mm: 2000, orientation_degrees: s.row % 2 === 0 ? 0 : 180 },
      })),
      station_slots: [],
      benches: [],
      equipment: [],
      visual_models: withModel
        ? [{
            id: 42, url: `/e2e-models/${MODEL_KEY}.room.glb`, detail_url: `/e2e-models/${MODEL_KEY}.detail.glb`,
            sha256: SPECS[MODEL_KEY].sha256, rotation: 0, surface: SPECS[MODEL_KEY].surface,
            storage_spec: SPECS[MODEL_KEY].storage_spec,
          }]
        : [],
    },
  };
}

/** Opens the 3D dashboard on the 400-rack hall. */
export async function openLargeHall(page: Page, { withModel = true }: { withModel?: boolean } = {}) {
  await setupAuthenticatedSession(page, { permissions: ['dashboard.read'] });
  await page.route('**/api/labs/rooms/*/dcim-topology', (route) =>
    route.fulfill({ status: 404, json: { error: { message: 'Not found' } } }),
  );
  await page.route('**/api/labs/rooms/*/placement-review**', (route) =>
    route.fulfill({ status: 404, json: { error: { message: 'Not found' } } }),
  );
  await page.route('**/api/labs/dashboard/rooms**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/layout')) return route.fulfill({ json: layout(withModel) });
    return route.fulfill({ json: { data: [ROOM], meta: { pagination: { count: 1 } } } });
  });
  await page.route('**/e2e-models/*.glb', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    return route.fulfill({ contentType: 'model/gltf-binary', body: readFileSync(new URL(name, MODELS)) });
  });
  await page.goto('/dashboard/3d');
}
