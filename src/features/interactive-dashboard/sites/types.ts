import type { DashboardBuildingRead, DashboardBuildingRoomRead } from '@/shared/api/generated/api';
import type { Coordinates } from './projection';

/** `GET /api/labs/dashboard/buildings` and `/{building_id}` (backend: dashboard/docs/site-map.md). */
export type SiteLevel = 'ok' | 'warning' | 'critical' | 'unknown';

/** The contract types a level as any text; these are its values. */
interface Judged {
  level: { value: SiteLevel; label: string };
}

export type Site = Omit<DashboardBuildingRead, 'level'> & Judged;
export type SiteRoom = Omit<DashboardBuildingRoomRead, 'level'> & Judged;

export interface SiteFloor extends Judged {
  /** 0 = ground, negative = basement, null = the rooms' floor text names no storey. */
  number: number | null;
  name: string;
  rooms: SiteRoom[];
}

export type SiteDetail = Site & { floors: SiteFloor[] };

/** What the editor writes. A city is given by name, with its country, and added when it is new. */
export interface SiteValues {
  name: string;
  place: { city: string; country: string; countryCode: string | null };
  address: string;
  timezone: string | null;
  coordinates: Coordinates | null;
}
