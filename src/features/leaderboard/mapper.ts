import type {
  LabsLeaderboardLabRetrieveApiResponse,
  LabsLeaderboardPersonaRetrieveApiResponse,
  LabsBenchesProfileRetrieveByIdApiResponse,
  LabsLeaderboardUsersProfileRetrieveByIdApiResponse,
  LabsLeaderboardUsersWeeklyUsageRetrieveByIdApiResponse,
  LabsBenchesWeeklyUsageRetrieveByIdApiResponse,
} from '@/shared/api/generated/api';
import type {
  AccessLocation,
  LabItem,
  LabProfile,
  LeaderboardAssessment,
  PersonaItem,
  TopProjectItem,
  UserProfile,
  WeeklyUsageItem,
} from './types';

type RecordValue = Record<string, unknown>;

const rateOrNull = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const choiceValue = (value: unknown): string => {
  if (typeof value === 'string') return value;
  const rec = (value as RecordValue) ?? {};
  return typeof rec.value === 'string' ? rec.value : '';
};
const asAccessLocation = (value: unknown): AccessLocation => {
  const v = choiceValue(value);
  return v === 'office' || v === 'home' ? v : 'unknown';
};

const mapScored = (row: RecordValue) => ({
  score: rateOrNull(row.score),
  session_hours: num(row.session_hours),
  session_hours_target: rateOrNull(row.session_hours_target),
});

const mapTopProjects = (projects?: unknown[]): TopProjectItem[] => {
  if (!Array.isArray(projects)) return [];
  return projects.map((p, index) => {
    if (typeof p === 'string') {
      return { project_id: index + 1, project_name: p, total_minutes: 0 };
    }
    const rec = (p as RecordValue) ?? {};
    return {
      project_id: (rec.project_id as number) ?? index + 1,
      project_name: (rec.project_name as string) ?? (rec.name as string) ?? '',
      total_minutes: (rec.total_minutes as number) ?? 0,
    };
  });
};

export function mapPersonaResponse(response: LabsLeaderboardPersonaRetrieveApiResponse): PersonaItem[] {
  const rows = Array.isArray(response.data) ? response.data : [];
  return rows.map((rowItem: unknown) => {
    const row = (rowItem as RecordValue) ?? {};
    return {
      id: (row.id as number) ?? 0,
      username: (row.username as string) ?? '',
      display_name: (row.display_name as string) ?? null,
      avatar: (row.avatar as string) ?? null,
      ...mapScored(row),
      booking_attendance: rateOrNull(row.booking_attendance),
      resolved_bookings: num(row.resolved_bookings),
      attended_bookings: num(row.attended_bookings),
      released_hours: num(row.released_hours),
      access_location: asAccessLocation(row.access_location),
      office_session_rate: rateOrNull(row.office_session_rate),
      home_session_rate: rateOrNull(row.home_session_rate),
      unknown_location_rate: rateOrNull(row.unknown_location_rate),
      extended_hours_rate: (row.extended_hours_rate as number) ?? 0,
      labs_accessed: (row.labs_accessed as number) ?? 0,
      active_rate: rateOrNull(row.active_rate),
      ad_hoc_rate: rateOrNull(row.ad_hoc_rate),
      total_bookings: (row.total_bookings as number) ?? 0,
      no_show_bookings: (row.no_show_bookings as number) ?? 0,
      booking_utilization: rateOrNull(row.booking_utilization),
      slot_adherence: rateOrNull(row.slot_adherence),
      early_release_rate: rateOrNull(row.early_release_rate),
      idle_reserved_minutes: (row.idle_reserved_minutes as number) ?? 0,
      total_sessions: (row.total_sessions as number) ?? 0,
      total_usage_minutes: (row.total_usage_minutes as number) ?? 0,
      active_usage_minutes: (row.active_usage_minutes as number) ?? 0,
      avg_session_minutes: (row.avg_session_minutes as number) ?? 0,
      longest_session_minutes: (row.longest_session_minutes as number) ?? 0,
      last_remote: (row.last_remote_at as string) ?? null,
      top_projects: mapTopProjects(row.top_projects as unknown[]),
    };
  });
}

export function mapLabResponse(response: LabsLeaderboardLabRetrieveApiResponse): LabItem[] {
  const rows = Array.isArray(response.data) ? response.data : [];
  return rows.map((rowItem: unknown) => {
    const row = (rowItem as RecordValue) ?? {};
    return {
      id: (row.id as number) ?? 0,
      lab_name: (row.lab_name as string) ?? (row.name as string) ?? null,
      computer_name: (row.computer_name as string) ?? null,
      image: (row.image as string) ?? null,
      ...mapScored(row),
      active_users: (row.active_users as number) ?? 0,
      availability: rateOrNull(row.availability),
      utilization_rate: rateOrNull(row.utilization_rate),
      booking_fill: rateOrNull(row.booking_fill),
      reserved_unused_rate: rateOrNull(row.reserved_unused_rate),
      reserved_unused_minutes: num(row.reserved_unused_minutes),
      available_minutes: num(row.available_minutes),
      held_minutes: num(row.held_minutes),
      booking_attendance: rateOrNull(row.booking_attendance),
      total_bookings: (row.total_bookings as number) ?? 0,
      no_show_bookings: (row.no_show_bookings as number) ?? 0,
      booking_utilization: rateOrNull(row.booking_utilization),
      early_release_rate: rateOrNull(row.early_release_rate),
      idle_reserved_minutes: (row.idle_reserved_minutes as number) ?? 0,
      last_remote: (row.last_remote_at as string) ?? null,
      total_sessions: (row.total_sessions as number) ?? 0,
      total_usage_minutes: (row.total_usage_minutes as number) ?? 0,
      downtime_hours: num(row.downtime_minutes) / 60,
      top_projects: mapTopProjects(row.top_projects as unknown[]),
    };
  });
}

export function mapUserProfileResponse(response: LabsLeaderboardUsersProfileRetrieveByIdApiResponse): UserProfile {
  const profile = (response.data as RecordValue) ?? {};
  return {
    total_sessions: num(profile.total_sessions),
    score: rateOrNull(profile.score),
    top_projects: mapTopProjects(profile.top_projects as unknown[]),
  };
}

export function mapLabProfileResponse(response: LabsBenchesProfileRetrieveByIdApiResponse): LabProfile {
  const profile = (response.data as RecordValue) ?? {};
  return {
    total_sessions: num(profile.total_sessions),
    active_users: num(profile.active_users),
    top_projects: mapTopProjects(profile.top_projects as unknown[]),
  };
}

/** One slot of GET .../weekly-usage: session minutes in an hour of a weekday (day 0 is Sunday). */
type RawUsageItem = { day?: number; hour?: number; usage?: number };

/** Sums the 168 hourly slots into minutes per weekday, 1 (Monday) to 7 (Sunday). */
const mapWeeklyUsage = (items: RawUsageItem[]): WeeklyUsageItem[] => {
  if (!Array.isArray(items) || items.length === 0) return [];
  const dayMinutes = new Map<number, number>();
  for (const item of items) {
    const weekday = item.day === 0 ? 7 : item.day ?? 0;
    if (weekday < 1 || weekday > 7) continue;
    dayMinutes.set(weekday, (dayMinutes.get(weekday) ?? 0) + (item.usage ?? 0));
  }
  return [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, total_minutes: dayMinutes.get(weekday) ?? 0 }));
};

export function mapUserWeeklyUsageResponse(response: LabsLeaderboardUsersWeeklyUsageRetrieveByIdApiResponse): WeeklyUsageItem[] {
  return mapWeeklyUsage(response.data as RawUsageItem[]);
}

export function mapLabWeeklyUsageResponse(response: LabsBenchesWeeklyUsageRetrieveByIdApiResponse): WeeklyUsageItem[] {
  return mapWeeklyUsage(response.data as RawUsageItem[]);
}

const asChoice = (value: unknown) => {
  const rec = (value as RecordValue) ?? {};
  return { value: String(rec.value ?? ''), label: String(rec.label ?? rec.value ?? '') };
};
const asList = (value: unknown): RecordValue[] => (Array.isArray(value) ? value.filter((v) => v && typeof v === 'object') as RecordValue[] : []);
const asPeriod = (value: unknown) => {
  const rec = (value as RecordValue) ?? {};
  return { starts_at: String(rec.starts_at ?? ''), ends_at: String(rec.ends_at ?? '') };
};
const numberOrNull = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** `{data: {...}}` from GET .../assessment. */
export function mapAssessmentResponse(response: unknown): LeaderboardAssessment {
  const data = (((response as RecordValue) ?? {}).data as RecordValue) ?? {};
  return {
    period: asPeriod(data.period),
    previous_period: asPeriod(data.previous_period),
    rating: asChoice(data.rating),
    score: numberOrNull(data.score),
    previous_score: numberOrNull(data.previous_score),
    summary: String(data.summary ?? ''),
    total_sessions: Number(data.total_sessions ?? 0),
    total_bookings: Number(data.total_bookings ?? 0),
    kpis: asList(data.kpis).map((kpi) => ({
      kpi: asChoice(kpi.kpi),
      unit: choiceValue(kpi.unit) === 'hours' ? 'hours' as const : 'ratio' as const,
      value: numberOrNull(kpi.value),
      previous_value: numberOrNull(kpi.previous_value),
      target: numberOrNull(kpi.target),
      attainment: numberOrNull(kpi.attainment),
      is_higher_better: kpi.is_higher_better !== false,
      weight: Number(kpi.weight ?? 0),
      status: asChoice(kpi.status),
    })),
    strengths: asList(data.strengths).map((item) => ({ kpi: asChoice(item.kpi), text: String(item.text ?? '') })),
    development_areas: asList(data.development_areas).map((item) => ({
      kpi: asChoice(item.kpi),
      severity: asChoice(item.severity),
      text: String(item.text ?? ''),
      recommendation: String(item.recommendation ?? ''),
    })),
  };
}
