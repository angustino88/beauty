import type { Coordinates } from './projection';

/** Wire types of `GET /api/labs/dashboard/buildings` and `/{building_id}` (backend: dashboard/docs/site-map.md). */
export type SiteLevel = 'ok' | 'warning' | 'critical' | 'unknown';

interface Named {
  id: number;
  name: string;
}

interface Footprint {
  level: { value: SiteLevel; label: string };
  station_count: number;
  rack_count: number;
  rack_units_total: number;
  rack_units_used: number;
  /** Null when no power meter reports. */
  power_w: number | null;
  power_capacity_w: number | null;
  /** Over the rooms with both a reading and a capacity, so not always `power_w / power_capacity_w`. */
  power_usage_percent: number | null;
  observed_at: string | null;
}

export interface Site extends Footprint {
  id: number;
  name: string;
  address: string;
  timezone: string | null;
  coordinates: Coordinates | null;
  city: Named | null;
  country: Named | null;
  room_count: number;
  critical_room_count: number;
  warning_room_count: number;
  unknown_room_count: number;
}

export interface SiteRoom extends Footprint {
  id: number;
  sku: string;
  name: string;
  length_m: number | null;
  width_m: number | null;
  temperature_c: number | null;
  humidity_percent: number | null;
}

export interface SiteFloor {
  /** 0 = ground, negative = basement, null = the rooms' floor text names no storey. */
  number: number | null;
  name: string;
  level: { value: SiteLevel; label: string };
  rooms: SiteRoom[];
}

export interface SiteDetail extends Site {
  floors: SiteFloor[];
}

export interface SiteLocationUpdate {
  coordinates: Coordinates | null;
  timezone: string | null;
  address: string;
}
