import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';

dayjs.extend(utc);

// ─── Bench Groups ─────────────────────────────────────────────────────────────

export interface BenchGroup {
  id: number;
  name: string;
  description?: string;
  is_active?: boolean;
}

// ─── Dashboard Bench Model (GET /api/labs/dashboard) ──────────────────────────

export interface DashboardComputer {
  id: number;
  sku?: string;
  name?: string;
  ip_address: string | null;
  os_name: string;
  rdp_file_url: string | null;
  activity_status: string;
  remote_user: string;
  remote_user_display_name: string;
  remote_computer: string | null;
  remote_ip: string | null;
  /** Start of the current offline or inactive spell; null for other statuses. */
  status_started_at: string | null;
}

export interface DashboardBench {
  id: number;
  sku: string;
  name: string;
  lifecycle_status: string;
  condition: string;
  bench_group: BenchGroup | null;
  bench_type: { id: number; name: string } | null;
  location: {
    station_id: number | null;
    station_name: string | null;
    room_id: number | null;
    room_name: string | null;
    building_name: string | null;
    slot_label: string | null;
  } | null;
  is_favorite?: boolean;
  current_booking: {
    id: number;
    booking_code: string;
    starts_at: string;
    ends_at: string;
    status: string;
    user: {
      id: number;
      username: string;
      display_name?: string;
    } | null;
  } | null;
  /** The first computer; `computers` holds them all. */
  computing: DashboardComputer | null;
  computers: DashboardComputer[];
  samples: Array<{ id: number; sku?: string; name?: string }>;
  licenses: Array<{ id: number; sku?: string; name?: string }>;
  assigned_equipment_count: number;
  image_url: string | null;
  updated_at: string;

}

// ─── Filter Options ───────────────────────────────────────────────────────────

export interface BenchFilterOptions {
  bench_groups: BenchGroup[];
  locations: string[];
  statuses: string[];
}

// ─── Column Filters ───────────────────────────────────────────────────────────

export interface DashboardColumnFilters {
  status: string[];
  lab_group_ids: number[];
  sample_filter_values: string[];
  sample_ids: number[];
  license_filter_values: string[];
  license_ids: number[];
}

export const SUMMARY_STATUS_VALUES = ['free', 'active', 'inactive', 'maintaining', 'offline'] as const;
export type SummaryStatus = (typeof SUMMARY_STATUS_VALUES)[number] | null;

export const INITIAL_COLUMN_FILTERS: DashboardColumnFilters = {
  status: [],
  lab_group_ids: [],
  sample_filter_values: [],
  sample_ids: [],
  license_filter_values: [],
  license_ids: [],
};

// ─── Query Params & Response ──────────────────────────────────────────────────

export interface DashboardPageParams {
  page: number;
  page_size: number;
  search?: string;
  status?: string[];
  bench_group?: number[];
  sample_ids?: number[];
  license_ids?: number[];
  is_favorite?: boolean;
}

export interface DashboardPageResponse {
  total_count: number;
  results: DashboardBench[];
}

// ─── Operational Summary ──────────────────────────────────────────────────────

export interface DashboardOperationalSummary {
  total_benches: number;
  active_bookings_count: number;
  favorited_benches_count: number;
  lifecycle_distribution: Record<string, number>;
  condition_distribution: Record<string, number>;
  /** Computers per activity status. */
  activity_distribution: Record<string, number>;
  /** Benches with a computer in the status: what the status chips count and filter by. */
  bench_activity_distribution: Record<string, number>;
  utilization_rate: number;
  // Compatibility fields
  total?: number;
  status?: Record<string, number>;
}

export type DashboardSummaryResponse = DashboardOperationalSummary & {
  total: number;
  status: Record<string, number>;
};

export interface DerivedDashboardStats {
  totalCount: number;
  freeCount: number;
  activeCount: number;
  inactiveCount: number;
  maintainingCount: number;
  offlineCount: number;
}

/** Booking statuses that mean the bench is booked now. */
const BOOKING_LIVE_STATUSES: ReadonlySet<string> = new Set(['reserved', 'in_progress']);

/** Returns true if a bench/lab has an active booking RIGHT NOW */
/** A booking that is live right now: inside its window with a live status. */
export function isCurrentlyBooked(
  booking?: DashboardBench['current_booking'] | DashboardBenchDetail['current_booking'],
): boolean {
  if (!booking?.starts_at || !booking.ends_at) return false;
  const now = dayjs.utc();
  return (
    now.isAfter(dayjs.utc(booking.starts_at)) &&
    now.isBefore(dayjs.utc(booking.ends_at)) &&
    BOOKING_LIVE_STATUSES.has(booking.status)
  );
}

// ─── Detail Types (GET /api/labs/dashboard/benches/{bench_id}) ────────────────

/** A computer of the bench detail; its IP and remote session are only on the dashboard row. */
export interface DashboardDetailComputer {
  id: number;
  sku?: string;
  name?: string;
  activity_status: string;
  last_agent_report_at: string | null;
  is_stale: boolean | null;
  /** Start of the current offline or inactive spell; null for other statuses. */
  status_started_at: string | null;
}

export interface DashboardBenchDetail {
  id: number;
  sku: string;
  name: string;
  lifecycle_status: string;
  condition: string;
  bench_group: BenchGroup | null;
  bench_type: { id: number; name: string } | null;
  location: {
    station_id: number | null;
    station_name: string | null;
    room_id: number | null;
    room_name: string | null;
    building_name: string | null;
    slot_label: string | null;
  } | null;
  is_favorite?: boolean;
  current_booking: {
    id: number;
    booking_code: string;
    starts_at: string;
    ends_at: string;
    status: string;
  } | null;
  /** The first computer; `computers` holds them all. */
  computing: DashboardDetailComputer | null;
  computers: DashboardDetailComputer[];
  samples: Array<{ id: number; sku?: string; name?: string }>;
  licenses: Array<{ id: number; sku?: string; name?: string }>;
  assigned_equipment_count: number;
  image_url: string | null;
  updated_at: string;
  description?: string;
  documentation_url?: string;
  criticality?: string;
  equipment_by_category: Array<{
    id: number | null;
    name: string;
    equipment: Array<{
      id: number;
      sku: string;
      name: string;
      category: { id: number; name: string } | null;
      role: string;
      position: number;
      assigned_at: string;
      computing_activity: {
        status: string;
        last_agent_report_at: string | null;
        is_stale: boolean | null;
      } | null;
      licenses: Array<{ id: number; sku?: string; name?: string }>;
    }>;
  }>;
  upcoming_bookings: Array<{
    id: number;
    booking_code: string;
    starts_at: string;
    ends_at: string;
    status: string;
  }>;

}

