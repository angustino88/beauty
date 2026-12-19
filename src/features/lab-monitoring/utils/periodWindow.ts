import type { Dayjs } from "dayjs";

export interface MonitoringPeriodWindow {
  occurred_at_after?: string;
  occurred_at_before?: string;
}

/**
 * Converts a picked date range into the half-open `[occurred_at_after, occurred_at_before)` window
 * expected by `GET /api/labs/monitoring-events` and `/export`: from the start of the first day up
 * to, not including, the start of the day after the last day.
 */
export function monitoringPeriodWindow(
  range?: readonly [Dayjs | null | undefined, Dayjs | null | undefined] | null,
): MonitoringPeriodWindow {
  return {
    occurred_at_after: range?.[0]?.startOf("day").format() ?? undefined,
    occurred_at_before: range?.[1]?.startOf("day").add(1, "day").format() ?? undefined,
  };
}
