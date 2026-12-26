export function getDashboardErrorStatusCode(error: unknown): number | null {
  if (!error || typeof error !== 'object' || !('status' in error)) return null;
  const status = (error as { status: unknown }).status;
  return typeof status === 'number' ? status : null;
}

/**
 * Returns true when Dashboard should display an inline retry alert.
 * Covers both 4xx client errors (except 404) AND network/timeout/parsing failures
 * where RTK Query sets a string status (`FETCH_ERROR`, `TIMEOUT_ERROR`, etc.).
 */
export function shouldShowDashboardInlineError(
  isError: boolean,
  statusCode: number | null,
  hasData = false,
): boolean {
  if (!isError) return false;
  if (statusCode === 404) return false;
  return !shouldReplaceDashboard(statusCode, hasData);
}

/**
 * A server error takes over the page only when there is nothing to show. The dashboard refetches each time the window
 * gets focus, so one failed refresh must not wipe out a working screen.
 */
export function shouldReplaceDashboard(statusCode: number | null, hasData: boolean): boolean {
  return statusCode !== null && statusCode >= 500 && !hasData;
}
