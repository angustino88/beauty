import type { RoomCreate } from "@/shared/api/generated/api";
import type { NamedReference } from '@/shared/utils/resourceReferences';
import type { ILabAudit, IPrimaryOwner } from "@/features/lab-equipment/shared";
import type {
  AccessPolicy,
  ActivityStatus,
  Availability,
  Choice,
  Condition,
  LifecycleStatus,
  LocationState,
} from "../shared/resourceStatus";

export interface ILocationCountry {
  id: number;
  name: string;
  code?: string;
}

export interface ILocationCity {
  id: number;
  name: string;
}

export interface ILocationBuilding {
  id: number;
  name: string;
}

export interface ILocationInfo {
  location_string?: string | null;
  floor?: string | null;
  label?: string | null;
  country?: ILocationCountry | null;
  city?: ILocationCity | null;
  building?: ILocationBuilding | null;
}

export interface IRoomRackItem {
  id: number;
  sku: string;
  name?: string | null;
}

export interface IRoomSlotSummary {
  total_slots?: number;
  occupied_slots?: number;
  available_slots?: number;
}

export interface IRoom extends LocationState {
  /** Newest audit from the API (`{audited_at, result}`); read with toLastAudit. */
  last_audit?: unknown;
  id: number;
  sku: string;
  name: string;
  department?: NamedReference | null;
  group?: NamedReference | null;
  uid?: string;
  coordinate_unit?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  location?: string | null;
  country?: string | null;
  location_info?: ILocationInfo | null;
  rack_list: IRoomRackItem[] | number[];
  setup_capacity: number;
  rows?: number | null;
  cols?: number | null;
  slot_summary?: IRoomSlotSummary;
  length?: number | null;
  width?: number | null;
  floor?: string | null;
  size?: string | null;
  temperature: number | null;
  humidity: number | null;
  max_power: number | null;
  power_usage: number | null;
  label: string;
  primary_owner: IPrimaryOwner | null;
  lifecycle_status: Choice<LifecycleStatus>;
  access_policy: Choice<AccessPolicy>;
  condition: Choice<Condition>;
  availability: Availability;
  activity_status: Choice<ActivityStatus>;
  lab_audit: ILabAudit | null;
  remark?: string;
  image?: string | null;
}

export interface IRoomListResponse {
  total_count: number;
  data: IRoom[];
}

export interface IRoomParams {
  country_id?: string;
  city_id?: string;
  building_id?: string;
  owner_id?: string;
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  lifecycle_status?: string;
  access_policy?: string;
  condition?: string;
  activity_status?: string;
}

export interface IRoomPayload extends Partial<Omit<RoomCreate, "remark" | "power_capacity_w">> {
  max_power?: number | null;
  primary_owner?: number | null;
  sku?: string;
  name?: string;
  location?: string;
  label?: string;
  remark?: string | null;
  country?: number | null;
  city?: number | null;
  building?: number | null;
  floor?: string;
  length?: number | null;
  width?: number | null;
  rows?: number | null;
  cols?: number | null;
}

export interface IRoomDashboardRack {
  id: number;
  sku: string | null;
  name: string | null;
  slot_id: number | null;
  slot_code: string | null;
  slot_row: number | null;
  slot_col: number | null;
}

export interface IRoomDashboardSlot {
  id: number;
  row_index: number;
  col_index: number;
  slot_code: string;
  service_status?: 'usable' | 'blocked' | 'retired' | string;
  occupied?: boolean;
  rack: IRoomDashboardRack | null;
  /** Slot centre from the room's back-left corner (x across the width, y along the length), in mm. */
  x_mm?: number | null;
  y_mm?: number | null;
  width_mm?: number | null;
  depth_mm?: number | null;
  orientation_degrees?: number | null;
  /** station, storage, aisle, safety, utility or reserved. */
  slot_type?: string;
  /** Team, project or ticket holding the slot; empty when free. */
  reserved_for?: string;
  /** Last day of the reservation (YYYY-MM-DD), or `null` when open-ended. */
  reserved_until_date?: string | null;
}

/** Current conditions from fresh telemetry placed in a room or station. */
export interface IDashboardConditions {
  temperature_c: number | null;
  humidity_percent: number | null;
  power_w: number | null;
  observed_at: string | null;
  channel_count: number;
}

export interface IDashboardRackItem {
  equipment_id: number;
  sku: string;
  name: string;
  category: string | null;
  power_draw_w: number | null;
  rack_unit: number;
  rack_unit_height: number;
  rack_face: string;
  /** How the unit is held; older APIs send nothing, which means rails. */
  mount_type?: RackMountType;
  /** Side channel of a 0U unit. */
  zero_u_side?: "left" | "right" | null;
  /** Depth from the mounting face, when known. */
  depth_mm?: number | null;
  /** Recorded or manufacturer size; null when neither is known, absent from older APIs. */
  size_mm?: { width: number | null; depth: number | null; height: number | null } | null;
  /** A unit on a shelf: how far behind the mounting face its front sits. */
  shelf_offset_mm?: number | null;
  /** The unit's 3D model (equipment, then product model, then category); its asset is in the room's visual_models. */
  visual_model_id?: number | null;
}

export type RackMountType = "rails" | "shelf" | "ears" | "zero_u";

export interface IDashboardStationCapacity {
  bench_capacity: number | null;
  rack_units: number | null;
  rack_units_used?: number;
  power_capacity_w: number | null;
  power_reserved_w: number | null;
  power_installed_w?: number;
  max_load_kg: number | null;
  load_installed_kg?: number;
  network_port_capacity: number | null;
  installed_units?: number;
}

/** What the room mapping adds per station for the DCIM view. */
export interface IDashboardStationInfo {
  /** `kind` and `default_rack_units` come from newer APIs; older ones send only `{ id, name }`. */
  type?: { id: number; name: string; kind?: string | null; default_rack_units?: number | null } | null;
  capacity?: IDashboardStationCapacity;
  rack?: IDashboardRackItem[];
  storage_items_count?: number;
  conditions?: IDashboardConditions | null;
  layout?: { width_mm: number | null; depth_mm: number | null; height_mm: number | null; orientation_degrees: number | null };
}

/** A door or window cut into a room wall, measured along the wall from its `from` end. */
export interface IRoomWallOpening {
  kind: "door" | "double_door" | "window";
  offset_mm: number;
  width_mm: number;
  /** Filled in by the API (window 900 mm, door 0 mm); data written outside the API may lack them. */
  sill_mm?: number;
  height_mm?: number;
}

/** Room outline and fixed obstacles, in millimetres from the room corner (same frame as slot `x_mm`/`y_mm`). */
export interface IRoomGeometry {
  schema_version: 1;
  walls: { from: [number, number]; to: [number, number]; thickness_mm?: number; openings?: IRoomWallOpening[] }[];
  columns?: { x_mm: number; y_mm: number; width_mm: number; depth_mm: number }[];
}

/** Raised-floor tiles that are not plain solid tiles. */
export interface IRoomFloorTiles {
  schema_version: 1;
  tile_mm?: 500 | 600 | 610;
  tiles: { col: number; row: number; kind: "perforated" | "grate" | "cutout"; open_percent?: number }[];
}

export interface IRoomDashboardLayout {
  visualModels?: import("@/features/interactive-dashboard/models/resolve").VisualModelSource[];
  contents?: Record<number, import('./stationContents').StationPosition[]>;
  /** Units placed directly at a station rather than on a bench or at a rack unit, by station id. */
  stored?: Record<number, import('@/shared/api/generated/api').MappingEquipment[]>;
  /** 3D library model each station shows (own or its station type's), by station id. */
  station_models?: Record<number, number | null>;
  /** Capacity, rack contents and live conditions by station id. */
  stations?: Record<number, IDashboardStationInfo>;
  room: {
    id: number;
    sku: string | null;
    name: string | null;
    rows: number | null;
    cols: number | null;
    setup_capacity: number | null;
    width_m?: number | null;
    length_m?: number | null;
    /** Clear height under the ceiling or the lowest obstruction. */
    usable_height_m?: number | null;
    /** Rated floor load (kN/m²). */
    floor_load_kn_m2?: number | null;
    /** `null` when the room has no recorded geometry. */
    geometry?: IRoomGeometry | null;
    floor_tiles?: IRoomFloorTiles | null;
    conditions?: IDashboardConditions | null;
  };
  slots: IRoomDashboardSlot[];
  unplaced_racks: IRoomDashboardRack[];
}
