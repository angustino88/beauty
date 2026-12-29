import type { Page } from '@playwright/test';
import { setupAuthenticatedSession } from './mocks';

// Mocked Labs API for one measured 18 x 12 m data hall: two rack rows around a contained
// cold aisle, A/B power through two UPS and two PDUs, four CRAH units and two cable trays.

const ROOM = { id: 7, sku: 'DH-1', name: 'Data Hall 1', layout_rows: 2, layout_columns: 10, width_m: 18, length_m: 12 };
const RACKS_PER_ROW = 10;
const RACK_W = 600;
const RACK_D = 1200;
const ROW_X0 = 4200;
const ROW_Y = [3000, 5400];
const NOW = '2026-12-16T09:00:00Z';

/** Stable pseudo-random numbers so screenshots stay the same between runs. */
function jitter(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

interface MockStation {
  id: number;
  name: string;
  slotId: number;
  slotCode: string;
  row: number;
  col: number;
}

const STATIONS: MockStation[] = ROW_Y.flatMap((_, row) =>
  Array.from({ length: RACKS_PER_ROW }, (__, col) => {
    const letter = row === 0 ? 'A' : 'B';
    const code = `${letter}${String(col + 1).padStart(2, '0')}`;
    return { id: 100 + row * RACKS_PER_ROW + col, name: `Rack ${code}`, slotId: 300 + row * RACKS_PER_ROW + col, slotCode: code, row, col };
  }),
);

function rackItems(seed: number) {
  const count = 2 + Math.floor(jitter(seed) * 6);
  return Array.from({ length: count }, (_, i) => ({
    equipment_id: seed * 100 + i,
    sku: `SRV-${seed}-${i}`,
    name: i === 0 ? 'Top-of-rack switch' : `Compute node ${i}`,
    category: i === 0 ? 'Network' : 'Server',
    power_draw_w: i === 0 ? 180 : 650,
    rack_unit: i === 0 ? 41 : 2 + (i - 1) * 4,
    rack_unit_height: i === 0 ? 1 : 2,
    rack_face: 'front',
  }));
}

/** Walls, a door and a window, a building column and perforated cold-aisle tiles (`Room.geometry`, `Room.floor_tiles`). */
export const ROOM_PLAN = {
  usable_height_m: '3.200',
  floor_load_kn_m2: '12.00',
  geometry: {
    schema_version: 1,
    walls: [
      { from: [0, 0], to: [18000, 0], thickness_mm: 250, openings: [] },
      {
        from: [18000, 0],
        to: [18000, 12000],
        thickness_mm: 250,
        openings: [{ kind: 'window', offset_mm: 3000, width_mm: 4000, sill_mm: 900, height_mm: 1500 }],
      },
      {
        from: [18000, 12000],
        to: [0, 12000],
        thickness_mm: 250,
        openings: [{ kind: 'double_door', offset_mm: 7600, width_mm: 1800, sill_mm: 0, height_mm: 2400 }],
      },
      { from: [0, 12000], to: [0, 0], thickness_mm: 250, openings: [] },
    ],
    columns: [{ x_mm: 1200, y_mm: 9000, width_mm: 500, depth_mm: 500 }],
  },
  floor_tiles: {
    schema_version: 1,
    tile_mm: 600,
    tiles: [
      // The contained cold aisle between the rows (y 4200–5400 mm) under racks 1–10.
      ...[7, 8].flatMap((row) =>
        Array.from({ length: RACKS_PER_ROW }, (_, i) => ({ col: 7 + i, row, kind: 'perforated', open_percent: i % 3 === 0 ? 56 : 25 })),
      ),
      { col: 3, row: 15, kind: 'cutout' },
    ],
  },
};

function layout(withPlan = false) {
  const slots = STATIONS.map((s) => ({
    id: s.slotId,
    room_id: ROOM.id,
    row_index: s.row,
    col_index: s.col,
    slot_code: s.slotCode,
    x_mm: ROW_X0 + s.col * RACK_W,
    y_mm: ROW_Y[s.row],
    width_mm: RACK_W,
    depth_mm: RACK_D,
    // Row A faces the aisle towards the front of the room, row B faces back to it.
    orientation_degrees: s.row === 0 ? 0 : 180,
    slot_type: 'station',
    status: 'usable',
  }));
  // One free, measured slot at the end of each row for the find-space planner.
  slots.push(
    { id: 398, room_id: ROOM.id, row_index: 0, col_index: 10, slot_code: 'A11', x_mm: ROW_X0 + 10 * RACK_W, y_mm: ROW_Y[0], width_mm: RACK_W, depth_mm: RACK_D, orientation_degrees: 0, slot_type: 'station', status: 'usable' },
    { id: 399, room_id: ROOM.id, row_index: 1, col_index: 10, slot_code: 'B11', x_mm: ROW_X0 + 10 * RACK_W, y_mm: ROW_Y[1], width_mm: RACK_W, depth_mm: RACK_D, orientation_degrees: 180, slot_type: 'reserved', status: 'usable' },
  );
  return {
    data: {
      rooms: [withPlan ? { ...ROOM, ...ROOM_PLAN } : ROOM],
      // With the plan, free slot A11 is held for a project until the end of January.
      room_slots: withPlan
        ? slots.map((slot) => (slot.slot_code === 'A11' ? { ...slot, reserved_for: 'GPU phase 2', reserved_until_date: '2027-01-31' } : slot))
        : slots,
      stations: STATIONS.map((s) => {
        const items = rackItems(s.id);
        const used = items.reduce((sum, item) => sum + item.rack_unit_height, 0);
        const hot = s.slotCode === 'B07';
        return {
          id: s.id,
          sku: `RK-${s.slotCode}`,
          name: s.name,
          slot_id: s.slotId,
          visual_model_id: null,
          type: { id: 3, name: '42U server rack', kind: 'rack', default_rack_units: 42 },
          capacity: {
            bench_capacity: null,
            rack_units: 42,
            rack_units_used: used,
            power_capacity_w: 8000,
            power_installed_w: items.reduce((sum, item) => sum + (item.power_draw_w ?? 0), 0),
            power_reserved_w: null,
            max_load_kg: 1200,
            load_installed_kg: 180 + items.length * 28,
            network_port_capacity: 48,
          },
          rack: items,
          storage_items_count: 0,
          conditions: {
            temperature_c: hot ? 28.4 : Math.round((20 + jitter(s.id + 7) * 5) * 10) / 10,
            humidity_percent: 45,
            power_w: hot ? 7600 : Math.round(2500 + jitter(s.id + 3) * 4000),
            observed_at: NOW,
            channel_count: 2,
          },
          layout: { width_mm: RACK_W, depth_mm: RACK_D, height_mm: 2000, orientation_degrees: s.row === 0 ? 0 : 180 },
        };
      }),
      station_slots: [],
      benches: [],
      equipment: [],
      visual_models: [],
    },
  };
}

function choice<T extends string>(value: T) {
  return { value, label: value };
}

function node(id: number, code: string, kind: string, feed: string, x: number, y: number, size: [number, number, number], extra: Record<string, unknown> = {}) {
  return {
    id,
    room_id: ROOM.id,
    code,
    name: code,
    kind: choice(kind),
    power_feed: choice(feed),
    position_x_mm: x,
    position_y_mm: y,
    elevation_mm: 0,
    width_mm: size[0],
    depth_mm: size[1],
    height_mm: size[2],
    orientation_degrees: 0,
    rated_power_w: null,
    rated_cooling_w: null,
    supply_air_temp_c: null,
    airflow_cfm: null,
    is_redundant: false,
    metadata: {},
    created_at: NOW,
    updated_at: NOW,
    ...extra,
  };
}

function link(id: number, feed: string, source: number, target: { node?: number; station?: number }) {
  return {
    id,
    room_id: ROOM.id,
    label: '',
    link_type: choice('power'),
    power_feed: choice(feed),
    pathway: choice('overhead'),
    source_node_id: source,
    source_station_id: null,
    target_node_id: target.node ?? null,
    target_station_id: target.station ?? null,
    rated_capacity_w: null,
    bandwidth_gbps: null,
    source_port: '',
    target_port: '',
    waypoints_mm: [],
    created_at: NOW,
    updated_at: NOW,
  };
}

export function topology() {
  const nodes = [
    node(1, 'UPS-A', 'ups', 'feed_a', 1000, 10500, [1200, 900, 2000], { rated_power_w: 200000 }),
    node(2, 'UPS-B', 'ups', 'feed_b', 2600, 10500, [1200, 900, 2000], { rated_power_w: 200000 }),
    node(3, 'PDU-A', 'pdu', 'feed_a', 1200, 3800, [800, 800, 1900], { rated_power_w: 150000 }),
    node(4, 'PDU-B', 'pdu', 'feed_b', 1200, 5800, [800, 800, 1900], { rated_power_w: 150000 }),
    ...[0, 1, 2, 3].map((i) =>
      node(10 + i, `CRAH-${i + 1}`, 'crah', 'dual', 3000 + i * 3600, 11000, [1800, 900, 1950], {
        rated_cooling_w: 60000,
        supply_air_temp_c: '18.0',
        airflow_cfm: 9000,
      }),
    ),
    node(20, 'TRAY-1', 'cable_tray', 'none', 7200, 3600, [6600, 300, 100], { elevation_mm: 2600 }),
    node(21, 'TRAY-2', 'cable_tray', 'none', 7200, 6000, [6600, 300, 100], { elevation_mm: 2600 }),
  ];
  const links = [
    link(1, 'feed_a', 1, { node: 3 }),
    link(2, 'feed_b', 2, { node: 4 }),
    ...STATIONS.flatMap((s, i) => [link(100 + i * 2, 'feed_a', 3, { station: s.id }), link(101 + i * 2, 'feed_b', 4, { station: s.id })]),
  ];
  return {
    data: {
      room_id: ROOM.id,
      nodes,
      links,
      containment_zones: [
        {
          id: 1,
          room_id: ROOM.id,
          code: 'CA-1',
          name: 'Cold aisle 1',
          zone_type: choice('cold_aisle'),
          ashrae_class: choice('recommended'),
          x_mm: ROW_X0,
          y_mm: ROW_Y[0] + RACK_D,
          width_mm: RACKS_PER_ROW * RACK_W,
          depth_mm: ROW_Y[1] - ROW_Y[0] - RACK_D,
          height_mm: 2200,
          target_temp_min_c: '18.0',
          target_temp_max_c: '27.0',
          is_enclosed: true,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      power_summary: {
        capacity_w: 160000,
        it_load_w: 92000,
        feed_a_load_w: 46000,
        feed_b_load_w: 46000,
        estimated_pue: 1.42,
        measured_pue: null,
        pue_basis: 'estimated',
        facility_power_w: null,
        metered_station_count: 20,
        redundant_station_count: 20,
        unfed_station_count: 0,
        spof_station_ids: [],
      },
      thermal_summary: {
        cooling_capacity_w: 240000,
        heat_load_w: 92000,
        cooling_utilization_ratio: 0.38,
        ashrae_compliant_count: 19,
        ashrae_excursion_count: 1,
        avg_dew_point_c: 9.1,
        max_inlet_temp_c: 28.4,
      },
      can_edit: false,
    },
  };
}

function review() {
  return {
    data: {
      room_id: ROOM.id,
      tile_mm: 600,
      is_room_measured: true,
      preview_station_id: null,
      summary: { error_count: 0, warning_count: 1, info_count: 0 },
      stations: STATIONS.map((s) => {
        const x = ROW_X0 + s.col * RACK_W;
        const col = Math.floor(x / 600);
        const row = Math.floor(ROW_Y[s.row] / 600);
        const grid = `${String.fromCharCode(65 + Math.floor(col / 26))}${String.fromCharCode(65 + (col % 26))}${String(row + 1).padStart(2, '0')}`;
        const findings =
          s.slotCode === 'A10'
            ? [
                {
                  code: 'rear_clearance',
                  severity: { value: 'warning', label: 'Warning' },
                  message: 'Rear clearance is 700 mm; at least 914 mm is recommended.',
                  related_station_id: null,
                  related_node_code: null,
                },
              ]
            : [];
        return {
          station_id: s.id,
          name: s.name,
          slot_id: s.slotId,
          slot_code: s.slotCode,
          is_rack: true,
          grid_location: grid,
          orientation_degrees: s.row === 0 ? 0 : 180,
          is_footprint_assumed: false,
          front_clearance_mm: 1200,
          rear_clearance_mm: s.slotCode === 'A10' ? 700 : 1800,
          findings,
        };
      }),
    },
  };
}

/** 24 hourly temperature buckets per rack ending at `to`; rack B07 overheats twelve hours before the end. */
export function history(url: string) {
  const params = new URL(url).searchParams;
  const to = Date.parse(params.get('to') ?? NOW);
  const times = Array.from({ length: 24 }, (_, i) => new Date(to - (24 - i) * 3600_000).toISOString());
  return {
    data: {
      target: { type: 'room', id: ROOM.id, name: ROOM.name },
      resolution: { value: '1h', label: '1 hour' },
      starts_at: times[0],
      ends_at: new Date(to).toISOString(),
      series: STATIONS.map((s) => ({
        target: { type: 'station', id: s.id, name: s.name },
        metric: { id: 'temperature_c', name: 'Temperature' },
        unit: '°C',
        channel: null,
        points: times.map((observed_at, i) => {
          const value = (s.slotCode === 'B07' && i === 12 ? 33.5 : 21 + jitter(s.id + i) * 3).toFixed(4);
          return { observed_at, value, min: value, max: value };
        }),
      })),
    },
  };
}

/** Opens the 3D dashboard on the mocked data hall. */
const LEVEL_LABELS = { ok: 'OK', critical: 'Critical' } as const;

function sceneMetric(value: string, level: keyof typeof LEVEL_LABELS) {
  return {
    value, observed_at: NOW, is_stale: false, level: { value: level, label: LEVEL_LABELS[level] }, capacity: null, channel_count: 2,
  };
}

/** The server's levels for the hall as a dashboard reader gets them: one rack is critical, no device configuration. */
function telemetryScene(criticalRack: string) {
  return {
    data: {
      room: {
        id: ROOM.id, name: ROOM.name, level: { value: 'ok', label: 'OK' },
        metrics: { temperature_c: sceneMetric('23.4000', 'ok'), humidity_percent: sceneMetric('46.0000', 'ok') },
      },
      stations: STATIONS.map((station) => {
        const level = station.name === criticalRack ? 'critical' : 'ok';
        return {
          id: station.id, name: station.name, level: { value: level, label: LEVEL_LABELS[level] },
          metrics: { temperature_c: sceneMetric('24.6000', level) },
          children: { benches_with_telemetry: 0, equipment_with_telemetry: 0, worst_level: { value: 'ok', label: 'OK' } },
        };
      }),
      devices: [],
      gateway: null,
      thresholds_version: 1,
    },
  };
}

export async function openDataHall(
  page: Page,
  {
    withPlan = false,
    placementReviewReady,
    getTopology = topology,
    criticalRack,
  }: {
    withPlan?: boolean;
    placementReviewReady?: Promise<void>;
    getTopology?: typeof topology;
    /** Serves the room's telemetry scene, in which this rack is critical. */
    criticalRack?: string;
  } = {},
) {
  await setupAuthenticatedSession(page, { permissions: ['dashboard.read'] });
  if (criticalRack) {
    await page.route('**/api/labs/telemetry/rooms/*/scene', (route) => route.fulfill({ json: telemetryScene(criticalRack) }));
  }
  await page.route('**/api/labs/rooms/*/dcim-topology', (route) => route.fulfill({ json: getTopology() }));
  await page.route('**/api/labs/rooms/*/placement-review**', async (route) => {
    await placementReviewReady;
    await route.fulfill({ json: review() });
  });
  await page.route('**/api/labs/telemetry/targets/room/*/history**', (route) =>
    route.fulfill({ json: history(route.request().url()) }),
  );
  await page.route('**/api/labs/dashboard/rooms**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/layout')) return route.fulfill({ json: layout(withPlan) });
    return route.fulfill({ json: { data: [ROOM], meta: { pagination: { count: 1 } } } });
  });
  await page.goto('/dashboard/3d');
}
