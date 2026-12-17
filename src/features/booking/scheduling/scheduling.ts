/**
 * Recurring bookings (P2.1), booking limits (P2.4) and the calendar feed (P2.2): pure helpers and mappers.
 * Backend: lab-mango `core/labs/features/bench_bookings`, design `docs/proposals/booking-scheduling.md`.
 */

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAY_LABELS: Record<IsoWeekday, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun',
};

export const MAX_SERIES_OCCURRENCES = 100;
export const MAX_SERIES_SPAN_DAYS = 183;

export type RepeatEnd = 'count' | 'until';

export interface RepeatValues {
  enabled: boolean;
  weekdays: IsoWeekday[];
  intervalWeeks: number;
  end: RepeatEnd;
  count?: number;
  /** YYYY-MM-DD, inclusive. */
  until?: string;
}

export const DEFAULT_REPEAT: RepeatValues = { enabled: false, weekdays: [], intervalWeeks: 1, end: 'count', count: 4 };

export interface SeriesRuleRequest {
  bench_id: number;
  project_id: number;
  reason: string;
  weekdays: IsoWeekday[];
  interval_weeks: number;
  start_date: string;
  start_time: string;
  end_time: string;
  count?: number;
  end_date?: string;
  skip_unavailable?: boolean;
}

export interface SeriesCheckOccurrence {
  startsAt: string;
  endsAt: string;
  isBookable: boolean;
  problem: string | null;
}

export interface SeriesCheck {
  occurrences: SeriesCheckOccurrence[];
  canBookAll: boolean;
}

export interface BookingSeries {
  id: number;
  occurrenceIds: number[];
  skipped: { startsAt: string; problem: string | null }[];
}

export interface CalendarFeedState {
  isEnabled: boolean;
  createdAt: string | null;
  url: string | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const unwrap = (raw: unknown): Record<string, unknown> => {
  const outer = isRecord(raw) ? raw : {};
  return isRecord(outer.data) ? outer.data : outer;
};

const firstProblem = (raw: unknown): string | null => {
  if (!Array.isArray(raw) || raw.length === 0 || !isRecord(raw[0])) return null;
  return typeof raw[0].message === 'string' ? raw[0].message : null;
};

/** ISO weekday of a JavaScript date (Sunday = 7). */
export function isoWeekday(date: Date): IsoWeekday {
  const day = date.getDay();
  return (day === 0 ? 7 : day) as IsoWeekday;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Local wall-clock parts in the browser's zone; the server reads them in its own time zone. */
export function localDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function localTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The series request for a booking form whose first occurrence is ``startsAt``..``endsAt``. */
export function buildSeriesRule(args: {
  benchId: number;
  projectId: number;
  reason: string;
  startsAt: Date;
  endsAt: Date;
  repeat: RepeatValues;
}): SeriesRuleRequest {
  const { repeat } = args;
  const weekdays = repeat.weekdays.length ? [...repeat.weekdays].sort() : [isoWeekday(args.startsAt)];
  const rule: SeriesRuleRequest = {
    bench_id: args.benchId,
    project_id: args.projectId,
    reason: args.reason,
    weekdays,
    interval_weeks: repeat.intervalWeeks || 1,
    start_date: localDate(args.startsAt),
    start_time: localTime(args.startsAt),
    end_time: localTime(args.endsAt),
  };
  if (repeat.end === 'until' && repeat.until) rule.end_date = repeat.until;
  else rule.count = repeat.count ?? 4;
  return rule;
}

/** Why a repeat cannot be sent as is, or null. Mirrors the server's rule checks for a friendly message. */
export function repeatProblem(startsAt: Date, endsAt: Date, repeat: RepeatValues): string | null {
  if (!repeat.enabled) return null;
  if (localDate(startsAt) !== localDate(endsAt)) return 'A repeating booking must start and end on the same day.';
  if (repeat.end === 'count' && (!repeat.count || repeat.count < 1 || repeat.count > MAX_SERIES_OCCURRENCES)) {
    return `Repeat 1 to ${MAX_SERIES_OCCURRENCES} times.`;
  }
  if (repeat.end === 'until') {
    if (!repeat.until) return 'Choose the last date.';
    const days = (Date.parse(repeat.until) - Date.parse(localDate(startsAt))) / 86_400_000;
    if (days < 0) return 'The last date must be on or after the first booking.';
    if (days > MAX_SERIES_SPAN_DAYS) return `A repeating booking may span at most ${MAX_SERIES_SPAN_DAYS} days.`;
  }
  return null;
}

export function describeRepeat(repeat: RepeatValues, fallbackDay: IsoWeekday): string {
  const days = (repeat.weekdays.length ? [...repeat.weekdays].sort() : [fallbackDay]).map((d) => WEEKDAY_LABELS[d]);
  const every = repeat.intervalWeeks > 1 ? `Every ${repeat.intervalWeeks} weeks` : 'Every week';
  const end = repeat.end === 'until' && repeat.until ? `until ${repeat.until}` : `${repeat.count ?? 4} times`;
  return `${every} on ${days.join(', ')}, ${end}`;
}

export function mapSeriesCheck(raw: unknown): SeriesCheck {
  const data = unwrap(raw);
  const results = Array.isArray(data.results) ? data.results.filter(isRecord) : [];
  return {
    occurrences: results.map((row) => ({
      startsAt: String(row.starts_at ?? ''),
      endsAt: String(row.ends_at ?? ''),
      isBookable: row.is_bookable === true,
      problem: firstProblem(row.problems),
    })),
    canBookAll: data.can_book_all === true,
  };
}

export function mapBookingSeries(raw: unknown): BookingSeries {
  const data = unwrap(raw);
  const occurrences = Array.isArray(data.occurrences) ? data.occurrences.filter(isRecord) : [];
  const skipped = Array.isArray(data.skipped) ? data.skipped.filter(isRecord) : [];
  return {
    id: Number(data.id) || 0,
    occurrenceIds: occurrences.map((row) => Number(row.id) || 0),
    skipped: skipped.map((row) => ({ startsAt: String(row.starts_at ?? ''), problem: firstProblem(row.problems) })),
  };
}

export function mapCancelledCount(raw: unknown): number {
  const data = unwrap(raw);
  return Array.isArray(data.cancelled) ? data.cancelled.length : 0;
}

export function mapCalendarFeed(raw: unknown): CalendarFeedState {
  const data = unwrap(raw);
  return {
    isEnabled: data.is_enabled === true,
    createdAt: typeof data.created_at === 'string' ? data.created_at : null,
    url: typeof data.url === 'string' && data.url ? data.url : null,
  };
}

/** The API error code of an RTK Query error, if any. */
export function apiErrorCode(error: unknown): string | null {
  if (!isRecord(error) || !isRecord(error.data) || !isRecord(error.data.error)) return null;
  const code = error.data.error.code;
  return typeof code === 'string' ? code : null;
}

/** A fair-use limit refused the booking: a slot alert would not help, so show the message instead. */
export function isBookingLimitError(error: unknown): boolean {
  return apiErrorCode(error) === 'booking_limit_exceeded';
}

export interface BookingLimits {
  maxHorizonDays: number | null;
  maxActiveBookings: number | null;
  maxHoursPerWeek: number | null;
  hasBenchTypeLimits: boolean;
}

const optionalNumber = (value: unknown): number | null => (typeof value === 'number' ? value : null);

/** The fair-use limits from ``GET /bench-bookings/policy`` (P2.4); null fields mean no limit. */
export function mapBookingLimits(raw: unknown): BookingLimits {
  const data = unwrap(raw);
  return {
    maxHorizonDays: optionalNumber(data.max_horizon_days),
    maxActiveBookings: optionalNumber(data.max_active_bookings),
    maxHoursPerWeek: optionalNumber(data.max_hours_per_week),
    hasBenchTypeLimits: data.has_bench_type_limits === true,
  };
}

/** One sentence for the booking dialog, or null when nothing is limited. */
export function describeLimits(limits: BookingLimits | undefined): string | null {
  if (!limits) return null;
  const parts: string[] = [];
  if (limits.maxActiveBookings !== null) parts.push(`up to ${limits.maxActiveBookings} upcoming bookings`);
  if (limits.maxHoursPerWeek !== null) parts.push(`${limits.maxHoursPerWeek} hours a week`);
  if (limits.maxHorizonDays !== null) parts.push(`at most ${limits.maxHorizonDays} days ahead`);
  if (!parts.length) return limits.hasBenchTypeLimits ? 'Some bench types have booking limits.' : null;
  const suffix = limits.hasBenchTypeLimits ? ' Some bench types have their own limits.' : '';
  return `Fair-use limits: ${parts.join(', ')}.${suffix}`;
}
