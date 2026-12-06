/**
 * Delay before the next refresh may run, for a leading-edge throttle: 0 when the last refresh is at least
 * `everyMs` old (refresh now), otherwise the time left until it is.
 */
export function nextRefreshDelay(now: number, lastRefreshAt: number | null, everyMs: number): number {
  if (lastRefreshAt == null) return 0;
  return Math.max(0, everyMs - (now - lastRefreshAt));
}
