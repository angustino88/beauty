/**
 * Resolves the outcome of a failed `/api/refresh-token` call.
 * Only preserves a token if a concurrent login/refresh wrote a *newer* token than the
 * one that triggered the refresh; otherwise returns null so the caller forces logout
 * instead of retrying with the same expired access token.
 */
export function resolveFailedRefreshToken(
  previousToken: string | null,
  currentToken: string | null,
): string | null {
  if (currentToken && currentToken !== previousToken) {
    return currentToken;
  }
  return null;
}
