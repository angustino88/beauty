import dayjs from 'dayjs';

const EMPTY_VALUE = '–';

/** Formats an ISO/date timestamp as `DD MMM YYYY, HH:mm` (24-hour, locale-stable). */
export function formatDateTime(value?: string | Date | number | null, fallback = EMPTY_VALUE): string {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('DD MMM YYYY, HH:mm') : fallback;
}

/** Formats an ISO/date value as `DD MMM YYYY`. */
export function formatDate(value?: string | Date | number | null, fallback = EMPTY_VALUE): string {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('DD MMM YYYY') : fallback;
}

/** Formats a time-of-day as `HH:mm`. */
export function formatTime(value?: string | Date | number | null, fallback = EMPTY_VALUE): string {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('HH:mm') : fallback;
}
