export const BASE_RECONNECT_DELAY_MS = 1000;
export const MAX_RECONNECT_DELAY_MS = 30000;

/**
 * Exponential backoff with ±25% jitter to avoid thundering-herd reconnect spikes
 * when the server restarts.
 */
export function computeReconnectDelayMs(
  attempt: number,
  random: () => number = Math.random,
): number {
  const safeAttempt = Math.max(0, Math.min(attempt, 10));
  const base = Math.min(BASE_RECONNECT_DELAY_MS * (2 ** safeAttempt), MAX_RECONNECT_DELAY_MS);
  const jitterFactor = 0.75 + (Math.min(1, Math.max(0, random())) * 0.5);
  return Math.round(base * jitterFactor);
}
