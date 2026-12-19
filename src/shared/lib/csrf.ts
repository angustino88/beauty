import { getApiBaseUrl } from './backendTarget.ts';

const CSRF_STORAGE_KEY = 'lm:csrf_token';

/**
 * Each backend has its own CSRF cookie (the Router scopes it to /t/<prefix_key>/), so a token is only valid for the
 * backend that issued it. The token is stored with the API base URL it came from: when the selected backend
 * changes (another tab signed in elsewhere, or the user chose another workspace), the old token is not sent to the
 * new backend, and the refresh path (refreshCsrf.ts) fetches a fresh one.
 */
type StoredToken = { base: string; token: string };

function currentBase(): string {
  try {
    return getApiBaseUrl();
  } catch {
    return '';
  }
}

function readStored(raw: string | null, base: string): StoredToken | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredToken>;
    if (parsed && typeof parsed.token === 'string' && typeof parsed.base === 'string') {
      return { base: parsed.base, token: parsed.token };
    }
  } catch {
    // Written by an older version as the bare token.
  }
  return { base, token: raw };
}

/** Retrieves the CSRF token of `base` (default: the current backend) from sessionStorage or document cookie. */
export function getCsrfToken(base: string = currentBase()): string | null {
  try {
    const stored = readStored(sessionStorage.getItem(CSRF_STORAGE_KEY), base);
    if (stored && stored.base === base) return stored.token;

    if (typeof document !== 'undefined' && document.cookie) {
      const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
      if (match) return decodeURIComponent(match[1]);
    }
  } catch {
    // Storage or cookie access may be restricted.
  }
  return null;
}

/** Stores the CSRF token of `base` (default: the current backend), or clears it. */
export function setCsrfToken(token: string | null | undefined, base: string = currentBase()): void {
  try {
    if (token) {
      sessionStorage.setItem(CSRF_STORAGE_KEY, JSON.stringify({ base, token } satisfies StoredToken));
    } else {
      sessionStorage.removeItem(CSRF_STORAGE_KEY);
    }
  } catch {
    // Storage access may be restricted.
  }
}

export function clearCsrfToken(): void {
  setCsrfToken(null);
}
