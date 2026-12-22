import type {
  LabsDashboardRetrieveApiResponse,
  LabsDashboardSummaryRetrieveApiResponse,
  LabsDashboardBenchesRetrieveByBenchIdApiResponse,
  LabsBenchGroupsRetrieveApiResponse,
  LabsBenchesActionsFavoriteCreateByBenchIdApiResponse,
} from '@/shared/api/generated/api';
import type {
  BenchGroup,
  DashboardBench,
  DashboardComputer,
  DashboardDetailComputer,
  DashboardBenchDetail,
  DashboardPageResponse,
  DashboardSummaryResponse,
} from './types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

type RecordValue = Record<string, unknown>;

const asRecord = (value: unknown): RecordValue =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as RecordValue)
    : {};

const asNumber = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

const asNullableString = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function mapDashboardComputer(dto: unknown): DashboardComputer {
  const computer = asRecord(dto);
  return {
    id: asNumber(computer.id),
    sku: asString(computer.sku),
    name: asString(computer.name),
    ip_address: asNullableString(computer.ip_address),
    os_name: asString(computer.os_name),
    rdp_file_url: asNullableString(computer.rdp_file_url),
    activity_status: asString(computer.activity_status),
    remote_user: asString(computer.remote_user),
    remote_user_display_name: asString(computer.remote_user_display_name),
    remote_computer: asNullableString(computer.remote_computer),
    remote_ip: asNullableString(computer.remote_ip),
    status_started_at: asNullableString(computer.status_started_at),
  };
}

// ─── Map Dashboard Bench Item ─────────────────────────────────────────────────

export function mapDashboardBench(
  dto: LabsDashboardRetrieveApiResponse['data'][number] | RecordValue,
): DashboardBench {
  const item = asRecord(dto);
  const location = item.location ? asRecord(item.location) : null;
  const benchGroup = item.bench_group ? asRecord(item.bench_group) : null;
  const benchType = item.bench_type ? asRecord(item.bench_type) : null;
  const booking = item.current_booking ? asRecord(item.current_booking) : null;
  const bookingUser = booking?.user ? asRecord(booking.user) : null;
  // Without `computers`, the single `computing` object is all there is.
  const computers = asArray(item.computers ?? (item.computing ? [item.computing] : [])).map(mapDashboardComputer);

  const samples = asArray(item.samples).map((s) => {
    const rec = asRecord(s);
    return {
      id: asNumber(rec.id),
      sku: asString(rec.sku),
      name: asString(rec.name),
    };
  });

  const licenses = asArray(item.licenses).map((l) => {
    const rec = asRecord(l);
    return {
      id: asNumber(rec.id),
      sku: asString(rec.sku),
      name: asString(rec.name),
    };
  });

  return {
    id: asNumber(item.id),
    sku: asString(item.sku),
    name: asString(item.name),
    lifecycle_status: asString(asRecord(item.lifecycle_status).value),
    condition: asString(asRecord(item.condition).value),
    bench_group: benchGroup
      ? {
          id: asNumber(benchGroup.id),
          name: asString(benchGroup.name),
          description: asString(benchGroup.description),
        }
      : null,
    bench_type: benchType
      ? {
          id: asNumber(benchType.id),
          name: asString(benchType.name),
        }
      : null,
    location: location
      ? {
          ...locationRelations(location),
          slot_label: asNullableString(location.slot_label),
        }
      : null,
    is_favorite: Boolean(item.is_favorite),
    current_booking: booking
      ? {
          id: asNumber(booking.id),
          booking_code: asString(booking.booking_code),
          starts_at: asString(booking.starts_at),
          ends_at: asString(booking.ends_at),
          status: asString(booking.status),
          user: bookingUser
            ? {
                id: asNumber(bookingUser.id),
                username: asString(bookingUser.name),
                display_name: asString(bookingUser.name),
              }
            : null,
        }
      : null,
    computing: computers[0] ?? null,
    computers,
    samples,
    licenses,
    assigned_equipment_count: asNumber(item.assigned_equipment_count),
    image_url: asNullableString(item.image_url),
    updated_at: asString(item.updated_at),
  };
}

// ─── Map Dashboard List Response ──────────────────────────────────────────────

export function mapDashboardListResponse(response: LabsDashboardRetrieveApiResponse | RecordValue): DashboardPageResponse {
  const envelope = asRecord(response);
  const data = asArray(envelope.data);
  const pagination = asRecord(asRecord(envelope.meta).pagination);
  return {
    total_count: asNumber(pagination.count, data.length),
    results: data.map((item) => mapDashboardBench(item as RecordValue)),
  };
}

// ─── Map Dashboard Summary Response ───────────────────────────────────────────

export function mapDashboardSummaryResponse(
  dto: LabsDashboardSummaryRetrieveApiResponse | RecordValue,
): DashboardSummaryResponse {
  const envelope = asRecord(dto);
  const summary = asRecord(envelope.data);

  const totalBenches = asNumber(summary.total_benches);
  const activeBookings = asNumber(summary.active_bookings_count);
  const favoritedCount = asNumber(summary.favorited_benches_count);
  const utilizationRate = asNumber(summary.utilization_rate);

  const lifecycleDistribution = Object.entries(
    asRecord(summary.lifecycle_distribution),
  ).reduce<Record<string, number>>((acc, [k, v]) => {
    acc[k] = asNumber(v);
    return acc;
  }, {});

  const activityDistribution = Object.entries(
    asRecord(summary.activity_distribution || summary.status),
  ).reduce<Record<string, number>>((acc, [k, v]) => {
    acc[k] = asNumber(v);
    return acc;
  }, {});

  // Without the bench counts, the computer counts are the closest there is.
  const benchActivityDistribution = summary.bench_activity_distribution
    ? Object.fromEntries(
        Object.entries(asRecord(summary.bench_activity_distribution)).map(([key, value]) => [key, asNumber(value)]),
      )
    : activityDistribution;

  return {
    total_benches: totalBenches,
    active_bookings_count: activeBookings,
    favorited_benches_count: favoritedCount,
    lifecycle_distribution: lifecycleDistribution,
    condition_distribution: Object.fromEntries(
      Object.entries(asRecord(summary.condition_distribution)).map(([key, value]) => [key, asNumber(value)]),
    ),
    activity_distribution: activityDistribution,
    bench_activity_distribution: benchActivityDistribution,
    utilization_rate: utilizationRate,
    // Compatibility fields
    total: totalBenches,
    status: activityDistribution,
  };
}

// ─── Map Bench Groups ─────────────────────────────────────────────────────────

/** `GET /api/labs/bench-groups` returns `{data: [{groups, types, stations, ...}]}`. */
export function mapBenchGroupsResponse(dto: LabsBenchGroupsRetrieveApiResponse | RecordValue): BenchGroup[] {
  return asArray(asRecord(dto).data).flatMap((item) =>
    asArray(asRecord(item).groups).map((group) => {
      const rec = asRecord(group);
      return {
        id: asNumber(rec.id),
        name: asString(rec.name),
        description: asString(rec.description),
        is_active: Boolean(rec.is_active),
      };
    }),
  );
}

// ─── Map Bench Detail ─────────────────────────────────────────────────────────

/** Location relations (`station`, `room`, `building`, each `{id, name}`) read into the flat view fields. */
function locationRelations(location: Record<string, unknown>) {
  const station = asRecord(location.station);
  const room = asRecord(location.room);
  const building = asRecord(location.building);
  return {
    station_id: station.id != null ? asNumber(station.id) : null,
    station_name: asNullableString(station.name),
    room_id: room.id != null ? asNumber(room.id) : null,
    room_name: asNullableString(room.name),
    building_name: asNullableString(building.name),
  };
}

function mapDetailComputer(dto: unknown): DashboardDetailComputer {
  const computer = asRecord(dto);
  return {
    id: asNumber(computer.id),
    sku: asString(computer.sku),
    name: asString(computer.name),
    activity_status: asString(computer.activity_status),
    last_agent_report_at: asNullableString(computer.last_agent_report_at),
    is_stale: computer.is_stale != null ? Boolean(computer.is_stale) : null,
    status_started_at: asNullableString(computer.status_started_at),
  };
}

export function mapBenchDetailResponse(
  dto: LabsDashboardBenchesRetrieveByBenchIdApiResponse | RecordValue,
): DashboardBenchDetail {
  const envelope = asRecord(dto);
  const source = asRecord(envelope.data);

  const group = source.bench_group ? asRecord(source.bench_group) : null;
  const benchType = source.bench_type ? asRecord(source.bench_type) : null;
  const location = source.location ? asRecord(source.location) : null;
  const currentBooking = source.current_booking ? asRecord(source.current_booking) : null;
  const computers = asArray(source.computers ?? (source.computing ? [source.computing] : [])).map(mapDetailComputer);
  const equipmentByCategory = asArray(source.equipment_by_category);
  const upcomingBookings = asArray(source.upcoming_bookings);

  return {
    id: asNumber(source.id),
    sku: asString(source.sku),
    name: asString(source.name),
    lifecycle_status: asString(asRecord(source.lifecycle_status).value),
    condition: asString(asRecord(source.condition).value),
    bench_group: group
      ? {
          id: asNumber(group.id),
          name: asString(group.name),
          description: asString(group.description),
        }
      : null,
    bench_type: benchType
      ? {
          id: asNumber(benchType.id),
          name: asString(benchType.name),
        }
      : null,
    location: location
      ? {
          ...locationRelations(location),
          slot_label: asNullableString(location.slot_label),
        }
      : null,
    is_favorite: Boolean(source.is_favorite),
    current_booking: currentBooking
      ? {
          id: asNumber(currentBooking.id),
          booking_code: asString(currentBooking.booking_code),
          starts_at: asString(currentBooking.starts_at),
          ends_at: asString(currentBooking.ends_at),
          status: asString(currentBooking.status),
        }
      : null,
    computing: computers[0] ?? null,
    computers,
    samples: asArray(source.samples).map((s) => {
      const rec = asRecord(s);
      return { id: asNumber(rec.id), sku: asString(rec.sku), name: asString(rec.name) };
    }),
    licenses: asArray(source.licenses).map((l) => {
      const rec = asRecord(l);
      return { id: asNumber(rec.id), sku: asString(rec.sku), name: asString(rec.name) };
    }),
    assigned_equipment_count: asNumber(source.assigned_equipment_count),
    image_url: asNullableString(source.image_url),
    updated_at: asString(source.updated_at),
    description: asString(source.description),
    documentation_url: asString(source.documentation_url),
    criticality: asString(source.criticality),
    equipment_by_category: equipmentByCategory.map((cat) => {
      const catRec = asRecord(cat);
      return {
        id: catRec.id != null ? asNumber(catRec.id) : null,
        name: asString(catRec.name),
        equipment: asArray(catRec.equipment).map((eq) => {
          const eqRec = asRecord(eq);
          const eqCat = eqRec.category ? asRecord(eqRec.category) : null;
          const computingAct = eqRec.computing_activity
            ? asRecord(eqRec.computing_activity)
            : null;
          return {
            id: asNumber(eqRec.id),
            sku: asString(eqRec.sku),
            name: asString(eqRec.name),
            category: eqCat
              ? { id: asNumber(eqCat.id), name: asString(eqCat.name) }
              : null,
            role: asString(eqRec.role),
            position: asNumber(eqRec.position),
            assigned_at: asString(eqRec.assigned_at),
            computing_activity: computingAct
              ? {
                  status: asString(computingAct.status),
                  last_agent_report_at: asNullableString(computingAct.last_agent_report_at),
                  is_stale: computingAct.is_stale != null ? Boolean(computingAct.is_stale) : null,
                }
              : null,
            licenses: asArray(eqRec.licenses).map((lic) => {
              const licRec = asRecord(lic);
              return { id: asNumber(licRec.id), sku: asString(licRec.sku), name: asString(licRec.name) };
            }),
          };
        }),
      };
    }),
    upcoming_bookings: upcomingBookings.map((b) => {
      const bRec = asRecord(b);
      return {
        id: asNumber(bRec.id),
        booking_code: asString(bRec.booking_code),
        starts_at: asString(bRec.starts_at),
        ends_at: asString(bRec.ends_at),
        status: asString(bRec.status),
      };
    }),

  };
}

// ─── Map Favorite Response ────────────────────────────────────────────────────

export function mapFavoriteResponse(
  dto: LabsBenchesActionsFavoriteCreateByBenchIdApiResponse | RecordValue,
): { data: { is_favorite: boolean } } {
  const envelope = asRecord(dto);
  const data = asRecord(envelope.data);
  return {
    data: {
      is_favorite: Boolean(data.is_favorite ?? envelope.is_favorite ?? true),
    },
  };
}
