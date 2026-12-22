import { dayAfter } from './rangeBounds.ts';

/** A date range filter as calendar days (YYYY-MM-DD); either end may be open. */
export interface DayRange {
  from?: string;
  to?: string;
}

export const isRangeActive = (range: DayRange): boolean => Boolean(range.from || range.to);

/**
 * Whether a date or timestamp falls on a day inside the range, ends included. The day is read from the
 * value's first ten characters, so "2026-12-17T18:47:00+07:00" counts as 17 Dec. Without a date, a value
 * is outside any active range.
 */
export function inDayRange(value: string | null | undefined, range: DayRange): boolean {
  if (!isRangeActive(range)) return true;
  if (!value) return false;
  const day = value.slice(0, 10);
  if (range.from && day < range.from) return false;
  if (range.to && day > range.to) return false;
  return true;
}

export type SortDirection = 'ascend' | 'descend';

/** A sorted copy; rows without a value go last whichever way the sort runs. */
export function sortRows<T>(
  rows: readonly T[],
  key: (row: T) => string | number | null | undefined,
  direction: SortDirection,
): T[] {
  const sign = direction === 'ascend' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = key(a);
    const right = key(b);
    const leftEmpty = left === null || left === undefined || left === '';
    const rightEmpty = right === null || right === undefined || right === '';
    if (leftEmpty || rightEmpty) return leftEmpty === rightEmpty ? 0 : leftEmpty ? 1 : -1;
    if (left < right) return -sign;
    if (left > right) return sign;
    return 0;
  });
}

/** One page of rows, 1-based. */
export const pageOf = <T>(rows: readonly T[], page: number, pageSize: number): T[] =>
  rows.slice((page - 1) * pageSize, page * pageSize);

/**
 * A picked day range as an API's half-open window (QRY-5): `<field>_gte` is the first day kept and
 * `<field>_lt` the first day left out, so the range's last day is still included.
 */
export function rangeBounds(range: DayRange, field: string): Record<string, string> {
  return {
    ...(range.from ? { [`${field}_gte`]: range.from } : {}),
    ...(range.to ? { [`${field}_lt`]: dayAfter(range.to) } : {}),
  };
}
