import type { Coordinates } from './projection.ts';
import type { Site, SiteFloor, SiteLevel, SiteRoom } from './types.ts';

const SEVERITY: Record<SiteLevel, number> = { critical: 3, warning: 2, ok: 1, unknown: 0 };

export const LEVEL_WORDS: Record<SiteLevel, string> = { critical: 'Critical', warning: 'Warning', ok: 'OK', unknown: 'No data' };

export function worstLevel(levels: SiteLevel[]): SiteLevel {
  return levels.reduce<SiteLevel>((worst, level) => (SEVERITY[level] > SEVERITY[worst] ? level : worst), 'unknown');
}

/** Worst first; among equals the one with more critical, then more warning rooms, then by name. */
export function compareSites(a: Site, b: Site): number {
  return (
    SEVERITY[b.level.value] - SEVERITY[a.level.value] ||
    b.critical_room_count - a.critical_room_count ||
    b.warning_room_count - a.warning_room_count ||
    a.name.localeCompare(b.name)
  );
}

export const countLabel = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

const kilowatts = (watts: number) => (watts / 1000).toFixed(watts < 100_000 ? 1 : 0);

interface Power {
  power_w: number | null;
  power_capacity_w: number | null;
  power_usage_percent: number | null;
}

/**
 * The usage covers only rooms with both a meter and a rating. When other rooms add to one of the sums, "13 of 20 kW"
 * would contradict it, so the sums are then shown apart.
 */
export const isPowerComparable = (row: Power) =>
  row.power_w !== null && !!row.power_capacity_w && row.power_usage_percent !== null &&
  Math.abs((100 * row.power_w) / row.power_capacity_w - row.power_usage_percent) < 0.1;

/** "94.3 of 160 kW", or what is known of it. */
export function powerLabel(row: Power): string {
  const capacity = row.power_capacity_w ? `${kilowatts(row.power_capacity_w)} kW` : null;
  if (row.power_w === null) return capacity ? `No reading, ${capacity} rated` : 'No reading';
  if (!capacity) return `${kilowatts(row.power_w)} kW`;
  return isPowerComparable(row)
    ? `${kilowatts(row.power_w)} of ${capacity}`
    : `${kilowatts(row.power_w)} kW measured, ${capacity} rated`;
}

export function rackSpaceLabel(row: { rack_units_total: number; rack_units_used: number }): string {
  return `${Math.max(0, row.rack_units_total - row.rack_units_used)} U free of ${row.rack_units_total} U`;
}

/** Wall-clock time at the site as `HH:mm`; null when its time zone is unknown to this browser. */
export function siteTime(timezone: string | null, now: Date): string | null {
  if (!timezone) return null;
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(now);
  } catch {
    return null;
  }
}

/** What a room-level summary says in words, so the state never depends on colour alone. */
export function alarmLabel(site: Site): string {
  const parts = [
    site.critical_room_count && `${countLabel(site.critical_room_count, 'room')} critical`,
    site.warning_room_count && `${countLabel(site.warning_room_count, 'room')} with a warning`,
  ].filter(Boolean);
  if (parts.length) return parts.join(', ');
  if (!site.room_count) return 'No rooms yet';
  if (site.level.value === 'unknown') return 'No sensors reporting';
  return site.unknown_room_count
    ? `No alarms, ${countLabel(site.unknown_room_count, 'room')} without sensors`
    : 'No alarms';
}

/** Reads "10.7769, 106.7009" as copied from other map apps. Null when the text is not a position on the globe. */
export function parseCoordinates(text: string): Coordinates | null {
  if (/^-?\d+,-?\d+$/.test(text.trim())) return null; // "10,5" is more likely a decimal comma than two whole degrees
  const match = /^\(?\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*\)?$/.exec(text.trim());
  if (!match) return null;
  const [latitude, longitude] = [Number(match[1]), Number(match[2])];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export const formatCoordinates = (point: Coordinates | null) =>
  point ? `${point.latitude}, ${point.longitude}` : '';

/** A room's name may be blank; its SKU never is. */
export const roomLabel = (room: Pick<SiteRoom, 'name' | 'sku'>) => room.name || room.sku;

/** Stable key of a floor for the URL: its number, or its name when it has none. */
export const floorKey = (floor: SiteFloor) => (floor.number === null ? floor.name : String(floor.number));

/** The floor to open: the one asked for, the one with the room asked for, else the worst (the highest among equals). */
export function initialFloor(floors: SiteFloor[], key: string | null, roomId: number | null): SiteFloor | null {
  return (
    floors.find((floor) => floorKey(floor) === key) ??
    floors.find((floor) => floor.rooms.some((room) => room.id === roomId)) ??
    [...floors].sort((a, b) => SEVERITY[b.level.value] - SEVERITY[a.level.value])[0] ??
    null
  );
}
