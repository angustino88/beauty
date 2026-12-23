import type { Page, Request } from '@playwright/test';
import { setupAuthenticatedSession } from './mocks';

type Level = 'ok' | 'warning' | 'critical' | 'unknown';

const LABELS: Record<Level, string> = { ok: 'OK', warning: 'Warning', critical: 'Critical', unknown: 'Unknown' };
const ORDER: Level[] = ['unknown', 'ok', 'warning', 'critical'];
const choice = (level: Level) => ({ value: level, label: LABELS[level] });
const worst = (levels: Level[]) => levels.reduce<Level>((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a), 'unknown');

function room(
  id: number, name: string, level: Level, [length_m, width_m]: [number | null, number | null], racks: number, powerKw: number | null,
) {
  const capacity = racks ? racks * 6000 : null;
  return {
    id, sku: `RM-${id}`, name, length_m, width_m, level: choice(level),
    temperature_c: powerKw === null ? null : level === 'critical' ? 33.4 : 22.8,
    humidity_percent: powerKw === null ? null : 47,
    station_count: racks + 2, rack_count: racks, rack_units_total: racks * 42, rack_units_used: Math.round(racks * 42 * 0.61),
    power_w: powerKw === null ? null : powerKw * 1000, power_capacity_w: capacity,
    power_usage_percent: powerKw === null || !capacity ? null : Math.round((powerKw * 1e6) / capacity) / 10,
    observed_at: powerKw === null ? null : '2026-12-23T08:00:00Z',
  };
}
type RoomRow = ReturnType<typeof room>;

const floor = (number: number | null, name: string, rooms: RoomRow[]) => ({
  number, name, level: choice(worst(rooms.map((row) => row.level.value))), rooms,
});

function building(
  id: number, name: string, city: string, country: string, at: [number, number] | null, timezone: string | null,
  floors: ReturnType<typeof floor>[],
) {
  const rooms = floors.flatMap((row) => row.rooms);
  const total = (pick: (row: RoomRow) => number | null) => rooms.reduce((sum, row) => sum + (pick(row) ?? 0), 0);
  const count = (level: Level) => rooms.filter((row) => row.level.value === level).length;
  const powered = rooms.filter((row) => row.power_w !== null);
  return {
    id, name, address: at ? '12 Example Street' : '', timezone,
    coordinates: at && { latitude: at[0], longitude: at[1] },
    city: { id, name: city }, country: { id, name: country },
    room_count: rooms.length, critical_room_count: count('critical'), warning_room_count: count('warning'),
    unknown_room_count: count('unknown'),
    level: choice(worst(rooms.map((row) => row.level.value))),
    station_count: total((row) => row.station_count), rack_count: total((row) => row.rack_count),
    rack_units_total: total((row) => row.rack_units_total), rack_units_used: total((row) => row.rack_units_used),
    power_w: powered.length ? total((row) => row.power_w) : null,
    power_capacity_w: total((row) => row.power_capacity_w) || null,
    power_usage_percent: powered.length ? Math.round((1000 * total((row) => row.power_w)) / total((row) => row.power_capacity_w)) / 10 : null,
    observed_at: powered.length ? '2026-12-23T08:00:00Z' : null,
    floors,
  };
}

/** Same city twice, one country apart, one far away, one never placed. */
export const BUILDINGS = [
  building(1, 'HCM-DC1', 'Ho Chi Minh City', 'Vietnam', [10.7769, 106.7009], 'Asia/Ho_Chi_Minh', [
    floor(3, 'Level 3', [room(31, 'EMC chamber', 'ok', [12, 9], 2, 6.2), room(32, 'HIL lab', 'ok', [16, 10], 6, 21), room(33, 'Calibration', 'unknown', [null, null], 0, null)]),
    floor(2, 'Level 2', [room(21, 'Data Hall 01', 'critical', [24, 14], 40, 188), room(22, 'Data Hall 02', 'ok', [20, 14], 32, 121), room(23, 'UPS room', 'warning', [9, 6], 0, 14), room(24, 'Network core', 'ok', [7, 6], 4, 12)]),
    floor(1, 'Level 1', [room(11, 'Goods receipt', 'unknown', [14, 8], 0, null), room(12, 'Assembly lab', 'ok', [18, 12], 3, 9)]),
    floor(-1, 'Basement 1', [room(1, 'Chiller plant', 'ok', [16, 9], 0, 44)]),
  ]),
  building(2, 'HCM-LAB2', 'Ho Chi Minh City', 'Vietnam', [10.8506, 106.7719], 'Asia/Ho_Chi_Minh', [
    floor(1, 'Level 1', [room(41, 'Radar lab', 'ok', [12, 8], 4, 11)]),
  ]),
  building(3, 'HAN-LAB', 'Hanoi', 'Vietnam', [21.0285, 105.8542], 'Asia/Ho_Chi_Minh', [
    floor(5, 'Level 5', [room(51, 'Software lab', 'warning', [14, 9], 6, 22)]),
  ]),
  building(4, 'STR-HQ', 'Stuttgart', 'Germany', [48.7758, 9.1829], 'Europe/Berlin', [
    floor(0, 'Ground floor', [room(61, 'Server room', 'ok', [15, 10], 18, 61)]),
  ]),
  building(5, 'Annex East', 'Da Nang', 'Vietnam', null, null, [
    floor(null, 'Floor not recorded', [room(71, 'Store', 'unknown', [6, 5], 0, null)]),
  ]),
];

interface Saved { method: string; path: string; body: Record<string, unknown>; key?: string }

/** What a coordinator has for the site map. */
export const EDITOR = ['dashboard.read', 'reference_data.import'];

/** Signs in and mocks the building endpoints. Returns the writes sent. `existing` = [] is a new workspace. */
export async function setupSites(page: Page, permissions = ['dashboard.read'], existing = BUILDINGS) {
  await setupAuthenticatedSession(page, { permissions });
  const saved: Saved[] = [];
  const buildings = structuredClone(existing);
  const byName = (rows: { id: number; name: string }[]) => [...new Map(rows.map((row) => [row.name, row])).values()];
  const countries = byName(buildings.map((site) => site.country));
  const cities = byName(buildings.map((site) => site.city)).map((city) => (
    { ...city, country_id: countries.find((row) => row.name === buildings.find((site) => site.city.name === city.name)!.country.name)!.id }));
  const record = (request: Request) => {
    const body = request.postDataJSON();
    const key = request.headers()['idempotency-key'];
    saved.push({ method: request.method(), path: new URL(request.url()).pathname, body, ...(key && { key }) });
    return body;
  };
  await page.route('**/api/labs/dashboard/buildings**', (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop());
    if (!id) {
      const data = buildings.map((site) => ({ ...site, floors: undefined }));
      return route.fulfill({ json: { data, meta: { pagination: { count: data.length } } } });
    }
    const data = buildings.find((row) => row.id === id);
    return data
      ? route.fulfill({ json: { data } })
      : route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Not found.', details: [] } } });
  });
  const placeOf = (cityId: number) => {
    const { country_id, ...city } = cities.find((row) => row.id === cityId)!;
    return { city, country: countries.find((row) => row.id === country_id)! };
  };
  await page.route('**/api/labs/buildings', (route) => {
    const { city_id, ...body } = record(route.request());
    const place = placeOf(city_id);
    if (buildings.some((site) => site.name === body.name && site.city.id === city_id)) {
      const message = 'This city already has a building with this name.';
      return route.fulfill({ status: 409, json: { error: { code: 'location_conflict', message, details: [] } } });
    }
    const id = 900 + buildings.length;
    buildings.push({ ...building(id, body.name, place.city.name, place.country.name, null, null, []), ...body, ...place });
    return route.fulfill({ status: 201, json: { data: { id, ...body } } });
  });
  await page.route('**/api/labs/buildings/*', (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop());
    const { city_id, ...body } = record(route.request());
    Object.assign(buildings.find((row) => row.id === id)!, body, city_id && placeOf(city_id));
    return route.fulfill({ json: { data: { id, ...body } } });
  });
  for (const [path, rows] of [['countries', countries], ['cities', cities]] as const) {
    await page.route(`**/api/labs/${path}/options**`, (route) => {
      const query = new URL(route.request().url()).searchParams;
      const country = Number(query.get('country_id'));
      const data = rows.filter((row) => (
        row.name.toLowerCase().includes((query.get('q') ?? '').toLowerCase()) && (!country || !('country_id' in row) || row.country_id === country)));
      return route.fulfill({ json: { data: data.map(({ id, name }) => ({ id, sku: null, name })) } });
    });
    await page.route(`**/api/labs/locations/reference-data/${path}`, (route) => {
      const body = record(route.request());
      let row = rows.find((known) => known.name === body.name); // a replay
      if (!row) {
        row = { id: 500 + rows.length, ...body };
        (rows as object[]).push(row!);
      }
      return route.fulfill({ status: 201, json: { data: row } });
    });
  }
  await page.route('**/api/labs/dashboard/rooms?**', (route) => {
    const data = [
      ...buildings.flatMap((site) => site.floors.flatMap((level) => level.rooms.map(({ id, name }) => (
        { id, name, building: { id: site.id, name: site.name }, floor_name: level.name })))),
      { id: 99, name: 'Mobile lab', building: null, floor_name: null },
      { id: 100, name: '22', building: null, floor_name: null }, // named like another room's id
    ];
    return route.fulfill({ json: { data, meta: { pagination: { count: data.length } } } });
  });
  // The 3D view itself is not under test here: a room without a layout is enough to show where it is.
  await page.route('**/api/labs/dashboard/rooms/*/layout**', (route) =>
    route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Not found.', details: [] } } }),
  );
  await page.route('**/api/labs/rooms/*/dcim-topology', (route) =>
    route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Not found.', details: [] } } }),
  );
  return saved;
}
