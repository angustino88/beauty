/**
 * Sanitizes a post-login return path so redirects stay inside the app and never
 * bounce to `/` (empty redirect) or protocol-relative external URLs (`//evil.com`).
 */
export function sanitizeReturnPath(candidate: string | null | undefined, fallback = '/dashboard'): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  if (trimmed === '/' || trimmed === '/login' || trimmed.startsWith('/login?')) {
    return fallback;
  }
  return trimmed;
}
