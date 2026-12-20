import dayjs, { type Dayjs } from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek.js';
import type { LeaderboardFilter, LeaderboardRangePreset } from './types';

dayjs.extend(isoWeek);

/** Query bounds of a preset up to and including today: `date_lt` is tomorrow. All time sends no bounds. */
export function filterByPreset(preset: LeaderboardRangePreset, now: Dayjs = dayjs()): LeaderboardFilter {
  if (preset === 'all-time') return {};
  const start = preset === 'weekly' ? now.startOf('isoWeek') : now.startOf('month');
  return {
    date_gte: start.format('YYYY-MM-DD'),
    date_lt: now.add(1, 'day').format('YYYY-MM-DD'),
  };
}

/** The last instant an assessment period covers: its `ends_at` is the exclusive midnight after the last day. */
export function periodLastInstant(endsAt: string): Dayjs {
  return dayjs(endsAt).subtract(1, 'millisecond');
}

/** Whole days an assessment period covers, from `starts_at` up to the exclusive `ends_at`. */
export function periodDays(range: { starts_at: string; ends_at: string }): number {
  return periodLastInstant(range.ends_at).diff(range.starts_at, 'day') + 1;
}
