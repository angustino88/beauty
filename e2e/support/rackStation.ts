import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { setupAuthenticatedSession } from './mocks';

// Real backend rack shell (lab-mango reference model) at both levels, with its door spec.
const MODELS = new URL('../fixtures/models/', import.meta.url);
const SPECS = JSON.parse(readFileSync(new URL('specs.json', MODELS), 'utf8')) as Record<
  string,
  { sha256: string; surface: number; storage_spec: Record<string, unknown> }
>;
export const RACK_MODEL_KEY = 'server-rack-42u-600x1200';
export const RACK_ROOM_URL = `/e2e-models/${RACK_MODEL_KEY}.room.glb`;
export const RACK_DETAIL_URL = `/e2e-models/${RACK_MODEL_KEY}.detail.glb`;
const RACK_MODEL = {
  id: 42,
  url: RACK_ROOM_URL,
  detail_url: RACK_DETAIL_URL,
  sha256: SPECS[RACK_MODEL_KEY].sha256,
  rotation: 0,
  surface: SPECS[RACK_MODEL_KEY].surface,
  storage_spec: SPECS[RACK_MODEL_KEY].storage_spec,
};

export interface StationOptions {
  rackUnits: number | null;
  shelf: boolean;
  /** Give the station the backend rack shell. */
  model?: boolean;
  /** Select the station after loading (default true). */
  select?: boolean;
  /** Labs permissions of the signed-in user (default read only). */
  permissions?: string[];
  /** Equipment that can be mounted, and their records. */
  candidates?: { id: number; name: string; sku: string; power_draw_w: number | null; weight_kg: number | null; dimensions?: Record<string, number> }[];
}

type RackItem = Record<string, unknown> & { equipment_id: number };

const MOUNTED: RackItem = {
  equipment_id: 900,
  sku: 'SRV-01',
  name: 'Compute Node 01',
  category: 'Server',
  power_draw_w: 450,
  rack_unit: 10,
  rack_unit_height: 2,
  rack_face: 'front',
};

/** What the mocked backend holds, and the placement calls the page made. */
export interface RackBackend {
  rack: RackItem[];
  calls: { method: string; equipmentId: number; body: Record<string, unknown> | null }[];
}

// Mocked Labs API for one rack station (42U or unsized) with a shelf bench and a mounted device.

// A rack station whose type name has no "rack" word: only the API kind makes it a rack.
const STATION = { id: 1, sku: 'STN-001', name: 'Test Station 001' };
export const SHELF_UNIT = 20;
const SURFACE = { level: 0, name: 'Shelf', width_mm: 450, depth_mm: 600, height_mm: 0, origin_x_mm: 0, origin_y_mm: 0, source: 'default' };
const BENCH_LAYOUT = {
  data: {
    bench_id: 501,
    version: 1,
    revision: 'r1',
    surfaces: [SURFACE],
    items: [
      {
        equipment_id: 901,
        assignment_id: 77,
        position: null,
        footprint_mm: { width: 300, depth: 200 },
        height_mm: 80,
        is_out_of_bounds: false,
      },
    ],
    warnings: [],
    updated_at: null,
    updated_by: null,
    can_edit: false,
  },
};

function layout(options: StationOptions, backend: RackBackend) {
  return {
    data: {
      rooms: [{ id: 1, sku: 'ROOM-A', name: 'Server Room A', layout_rows: 2, layout_columns: 2, width_m: null, length_m: null }],
      room_slots: [
        { id: 11, room_id: 1, row_index: 0, col_index: 0, slot_code: 'A1', x_mm: null, y_mm: null, width_mm: null, depth_mm: null, orientation_degrees: 0 },
      ],
      stations: [
        {
          ...STATION,
          slot_id: 11,
          visual_model_id: options.model ? RACK_MODEL.id : null,
          type: { id: 3, name: 'Test Station Type', kind: 'rack', default_rack_units: options.rackUnits },
          capacity: {
            bench_capacity: 4,
            rack_units: options.rackUnits,
            rack_units_used: 4,
            power_capacity_w: 5000,
            power_reserved_w: null,
            max_load_kg: null,
            network_port_capacity: null,
          },
          rack: backend.rack,
          storage_items_count: 0,
          conditions: null,
          layout: { width_mm: 600, depth_mm: 1200, height_mm: 2000, orientation_degrees: 0 },
        },
      ],
      station_slots: [{ id: 21, station_id: 1, position_index: 0, slot_code: 'P1', label: 'Shelf position', width_mm: null }],
      benches: [
        {
          id: 501,
          uid: 'b-501',
          sku: 'BCH-501',
          name: 'Shelf Bench 501',
          setup_location_id: 1,
          station_slot_id: 21,
          visual_model_id: null,
          surfaces: [SURFACE],
          layout_version: 1,
          rack: options.shelf ? { rack_unit: SHELF_UNIT, rack_unit_height: 2, rack_face: 'front' } : null,
        },
      ],
      equipment: [
        {
          id: 901,
          uid: 'e-901',
          sku: 'DUT-01',
          name: 'Test Device 01',
          category: { id: 1, name: 'Device' },
          bench_id: 501,
          bench_assignment: { id: 77, role: 'dut', position: 0, is_monitored: false, assigned_at: '2026-01-01T00:00:00Z', layout: null },
          visual_model_id: null,
          footprint_mm: { width: 300, depth: 200 },
        height_mm: 80,
        },
      ],
      visual_models: options.model ? [RACK_MODEL] : [],
    },
  };
}

export async function openStation(page: Page, options: StationOptions): Promise<RackBackend> {
  const backend: RackBackend = { rack: [{ ...MOUNTED }], calls: [] };
  await setupAuthenticatedSession(page, { permissions: options.permissions ?? ['dashboard.read'] });
  const candidates = options.candidates ?? [];
  await page.route('**/api/labs/equipment/options**', (route) =>
    route.fulfill({ json: { data: { results: candidates.map(({ id, name, sku }) => ({ id, name, sku })) } } }),
  );
  await page.route(/\/api\/labs\/equipment\/\d+(\/placement)?(\?.*)?$/, (route) => {
    const request = route.request();
    const match = /equipment\/(\d+)(\/placement)?/.exec(new URL(request.url()).pathname);
    const equipmentId = Number(match?.[1]);
    if (!match?.[2]) {
      const record = candidates.find((candidate) => candidate.id === equipmentId);
      return record ? route.fulfill({ json: { data: record } }) : route.fulfill({ status: 404, json: { error: { message: 'Not found' } } });
    }
    const body = request.postDataJSON() as Record<string, unknown> | null;
    backend.calls.push({ method: request.method(), equipmentId, body });
    const others = backend.rack.filter((item) => item.equipment_id !== equipmentId);
    if (request.method() === 'DELETE') {
      backend.rack = others;
      return route.fulfill({ status: 204, body: '' });
    }
    const known = backend.rack.find((item) => item.equipment_id === equipmentId);
    const record = candidates.find((candidate) => candidate.id === equipmentId);
    backend.rack = [
      ...others,
      {
        equipment_id: equipmentId,
        sku: known?.sku ?? record?.sku ?? '',
        name: known?.name ?? record?.name ?? '',
        category: known?.category ?? null,
        power_draw_w: known?.power_draw_w ?? record?.power_draw_w ?? null,
        rack_unit: body?.rack_unit,
        rack_unit_height: body?.rack_unit_height,
        rack_face: body?.rack_face,
        mount_type: body?.mount_type,
        zero_u_side: body?.zero_u_side || null,
        depth_mm: body?.depth_mm ?? null,
        shelf_offset_mm: body?.shelf_offset_mm ?? null,
      },
    ];
    return route.fulfill({ json: { data: { equipment_id: equipmentId } } });
  });
  // No DCIM topology for this room: the page shows stations only.
  await page.route('**/api/labs/rooms/*/dcim-topology', (route) =>
    route.fulfill({ status: 404, json: { error: { message: 'Not found' } } }),
  );
  // Operators read the room list from the operations API.
  await page.route(/\/api\/labs\/rooms(\?.*)?$/, (route) =>
    route.fulfill({ json: { data: [{ id: 1, sku: 'ROOM-A', name: 'Server Room A', layout_rows: 2, layout_columns: 2 }], meta: { pagination: { count: 1 } } } }),
  );
  await page.route('**/api/labs/rooms/1/mapping**', (route) => route.fulfill({ json: layout(options, backend) }));
  await page.route('**/api/labs/stations?**', (route) =>
    route.fulfill({ json: { data: [{ ...STATION, room_id: 1 }], meta: { pagination: { count: 1 } } } }),
  );
  await page.route('**/api/labs/telemetry/rooms/*/scene', (route) =>
    route.fulfill({ json: { data: { room_id: 1, stations: [], sensors: [] } } }),
  );
  await page.route('**/api/labs/benches/501/layout', (route) => route.fulfill({ json: BENCH_LAYOUT }));
  await page.route('**/api/labs/dashboard/rooms**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/layout')) return route.fulfill({ json: layout(options, backend) });
    return route.fulfill({
      json: { data: [{ id: 1, sku: 'ROOM-A', name: 'Server Room A', layout_rows: 2, layout_columns: 2 }], meta: { pagination: { count: 1 } } },
    });
  });
  await page.route('**/e2e-models/*.glb', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    return route.fulfill({ contentType: 'model/gltf-binary', body: readFileSync(new URL(name, MODELS)) });
  });
  await page.goto('/dashboard/3d');
  if (options.select !== false) await page.locator('.dcim-station-card').filter({ hasText: STATION.name }).click();
  return backend;
}
