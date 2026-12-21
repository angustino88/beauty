/**
 * Exclusive end bounds for `_lt` query parameters. Screens let people pick the last day or month they want
 * to see (ends included); the API takes the first day or month after it.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

/** The calendar day after `day` (YYYY-MM-DD): "2026-01-31" -> "2026-02-01". Other input is returned unchanged. */
export function dayAfter(day: string): string {
  const match = DAY.exec(day);
  if (!match) return day;
  const next = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  return `${pad(next.getUTCFullYear(), 4)}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/** The month after `month` (YYYY-MM): "2026-12" -> "2027-01". Other input is returned unchanged. */
export function monthAfter(month: string): string {
  const match = MONTH.exec(month);
  if (!match) return month;
  const next = new Date(Date.UTC(Number(match[1]), Number(match[2]), 1));
  return `${pad(next.getUTCFullYear(), 4)}-${pad(next.getUTCMonth() + 1)}`;
}
