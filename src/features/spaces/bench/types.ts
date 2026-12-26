import type { BenchCreate } from "@/shared/api/generated/api";
import type { NamedReference } from '@/shared/utils/resourceReferences';
import type { ILabAudit, IPrimaryOwner } from "@/features/lab-equipment/shared";
import type {
  ActivityStatus,
  Availability,
  Choice,
  Condition,
  LifecycleStatus,
  ResourceState,
} from "../shared/resourceStatus";

export interface IBench extends ResourceState {
  /** Newest audit from the API (`{audited_at, result}`); read with toLastAudit. */
  last_audit?: unknown;
  id: number;
  uid?: string;
  sku: string;
  name: string;
  bench_group?: { id: number; name: string } | null;
  bench_type?: { id: number; name: string } | null;
  /** The set-up this bench is meant to follow. */
  setup_template?: NamedReference | null;
  department?: NamedReference | null;
  group?: NamedReference | null;
  primary_owner?: IPrimaryOwner | null;
  setup_location_id?: number | null;
  station_slot_id?: number | null;
  station_slot_name?: string | null;
  /** Parent-first physical path of the station, e.g. building / room / station. */
  location_path?: string | null;
  station?: { id: number; sku: string; name: string } | null;
  room?: { id: number; sku: string; name: string } | null;
  shelf_count?: number;
  surface_width_mm?: number | null;
  surface_depth_mm?: number | null;
  equipment_count?: number;
  equipment_url?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  is_favorite?: boolean;
  lifecycle_status: Choice<LifecycleStatus>;
  condition: Choice<Condition>;
  availability: Availability;
  activity_status: Choice<ActivityStatus>;
  remark?: string | null;
  image?: string | null;
  location_name?: string | null;
  lab_audit?: ILabAudit | null;
}

export interface IBenchListResponse {
  total_count: number;
  data: IBench[];
}

export interface IBenchParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  bench_group_id?: string;
  type_id?: string;
  setup_location_id?: number | string;
  owner_id?: number | string;
  lifecycle_status?: string;
  condition?: string;
  activity_status?: string;
  favorite?: boolean;
}

export interface IBenchPayload extends Partial<Omit<BenchCreate, "remark">> {
  sku?: string;
  name?: string;
  type_id?: number | null;
  /** Bench group (`bench_group_id`); `group_id` is the department resource group. */
  bench_group_id?: number | null;
  group_id?: number | null;
  department_id?: number | null;
  owner_id?: number | null;
  /** Station the bench is set up on. */
  setup_location_id?: number | null;
  station_slot_id?: number | null;
  remark?: string | null;
}

export interface IBenchGroup {
  id: number;
  name: string;
}
