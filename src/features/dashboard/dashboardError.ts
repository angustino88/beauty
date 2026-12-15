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
): boolean {
  if (!isError) return false;
  if (statusCode === 404) return false;
  return statusCode === null || statusCode < 500;
}
