import type { Dayjs } from 'dayjs';

/**
 * Event query bounds for the days picked on screen, both included: from the first day's midnight to the
 * midnight after the last day (`occurred_at_lt` is exclusive).
 */
export function toOccurredAtBounds(range: [Dayjs | null | undefined, Dayjs | null | undefined] | null | undefined): {
  occurred_at_gte?: string;
  occurred_at_lt?: string;
} {
  return {
    occurred_at_gte: range?.[0]?.startOf('day').format() ?? undefined,
    occurred_at_lt: range?.[1]?.add(1, 'day').startOf('day').format() ?? undefined,
  };
}
