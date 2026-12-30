import type { Site, SiteFloor, SiteLevel, SiteRoom } from './types.ts';

/** Builders for the unit tests of this folder. */
const footprint = (level: SiteLevel) => ({
  level: { value: level, label: level },
  station_count: 0,
  rack_count: 0,
  rack_units_total: 0,
  rack_units_used: 0,
  power_w: null,
  power_capacity_w: null,
  power_usage_percent: null,
  observed_at: null,
});

let nextId = 1;

export function makeSite({ level = 'ok', ...values }: Partial<Omit<Site, 'level'>> & { level?: SiteLevel } = {}): Site {
  const id = values.id ?? nextId++;
  return {
    ...footprint(level),
    id,
    name: `Site ${id}`,
    address: '',
    timezone: null,
    coordinates: null,
    city: null,
    country: null,
    room_count: 1,
    critical_room_count: 0,
    warning_room_count: 0,
    unknown_room_count: 0,
    ...values,
  };
}

export function makeRoom(id: number, size: [number, number] | null = [10, 6]): SiteRoom {
  return {
    ...footprint('ok'),
    id,
    sku: `R-${id}`,
    name: `Room ${id}`,
    length_m: size?.[0] ?? null,
    width_m: size?.[1] ?? null,
    temperature_c: null,
    humidity_percent: null,
  };
}

export const makeFloor = (number: number | null, level: SiteLevel, roomIds: number[]): SiteFloor => ({
  number,
  name: number === null ? 'Annex' : `Level ${number}`,
  level: { value: level, label: level },
  rooms: roomIds.map((id) => makeRoom(id)),
});
