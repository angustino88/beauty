import { getSelectedBackend, isRouterMode } from './backendTarget.ts';

const CSRF_STORAGE_KEY = 'lm:csrf_token';

/**
 * Storage key of the current backend's token. In router mode every backend has its own Django CSRF secret, so the
 * token is kept per prefix (`lm:csrf_token:/t/<prefix_key>`) and a token of one backend is never sent to another.
 */
function storageKey(): string {
  if (!isRouterMode()) return CSRF_STORAGE_KEY;
  const prefix = getSelectedBackend()?.prefix;
  return prefix ? `${CSRF_STORAGE_KEY}:${prefix}` : CSRF_STORAGE_KEY;
}

/** Retrieves the current backend's CSRF token from sessionStorage, or (direct mode only) the `csrftoken` cookie. */
export function getCsrfToken(): string | null {
  try {
    const stored = sessionStorage.getItem(storageKey());
    if (stored) return stored;

    // Router mode: the resolver's nginx scopes backend cookies to /t/<prefix_key>/, so a `csrftoken` cookie
    // visible to the page would belong to some other service on this domain. Only the token from the body counts.
    if (!isRouterMode() && typeof document !== 'undefined' && document.cookie) {
      const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
      if (match) return decodeURIComponent(match[1]);
    }
  } catch {
    // Storage or cookie access may be restricted.
  }
  return null;
}

/** Stores or clears the current backend's CSRF token in sessionStorage. */
export function setCsrfToken(token: string | null | undefined): void {
  try {
    if (token) {
      sessionStorage.setItem(storageKey(), token);
    } else {
      sessionStorage.removeItem(storageKey());
    }
  } catch {
    // Storage access may be restricted.
  }
}

export function clearCsrfToken(): void {
  setCsrfToken(null);
}
