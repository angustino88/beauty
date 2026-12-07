/**
 * Router mode, user with several backends: the resolver's answer and the one-time sign-in credentials wait here
 * (sessionStorage, this tab only) while the user picks a backend on `/login/backend-select`.
 *
 * The ID token and the nonce secret can be exchanged with one backend only once: {@link takePendingCredentials}
 * hands them out a single time. After a failed exchange the list stays (`locked`) so the page can explain why
 * the user has to sign in with Microsoft again.
 */
import { normalizeBackendPrefix, type RoutedBackend } from '../../../shared/lib/backendTarget.ts';

const MAPPINGS_KEY = 'lm:backend:mappings';
const ID_TOKEN_KEY = 'lm:backend:pending-id-token';
const NONCE_SECRET_KEY = 'lm:backend:pending-nonce-secret';

export interface PendingBackendSelection {
  mappings: RoutedBackend[];
  /** True once the credentials were used (or lost): the list can no longer be signed in to. */
  locked: boolean;
}

function store(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function savePendingSelection(mappings: RoutedBackend[], idToken: string, nonceSecret: string): void {
  const s = store();
  if (!s) throw new Error('Session storage is unavailable.');
  s.setItem(MAPPINGS_KEY, JSON.stringify(mappings));
  s.setItem(ID_TOKEN_KEY, idToken);
  s.setItem(NONCE_SECRET_KEY, nonceSecret);
}

function readMappings(s: Storage): RoutedBackend[] {
  try {
    const raw = JSON.parse(s.getItem(MAPPINGS_KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((m: Partial<RoutedBackend>) => {
      const prefix = normalizeBackendPrefix(m?.prefix);
      if (!prefix) return [];
      return [{ backendId: String(m.backendId ?? prefix.slice(3)), name: String(m.name ?? ''), prefix }];
    });
  } catch {
    return [];
  }
}

/** The list waiting for a choice, or `null` when no selection is pending. */
export function getPendingSelection(): PendingBackendSelection | null {
  const s = store();
  if (!s) return null;
  const mappings = readMappings(s);
  if (mappings.length === 0) return null;
  const locked = !s.getItem(ID_TOKEN_KEY) || !s.getItem(NONCE_SECRET_KEY);
  return { mappings, locked };
}

export function hasPendingSelection(): boolean {
  return getPendingSelection() !== null;
}

/** Hands out the credentials once; the list stays, locked, until {@link clearPendingSelection}. */
export function takePendingCredentials(): { idToken: string; nonceSecret: string } | null {
  const s = store();
  if (!s) return null;
  const idToken = s.getItem(ID_TOKEN_KEY);
  const nonceSecret = s.getItem(NONCE_SECRET_KEY);
  s.removeItem(ID_TOKEN_KEY);
  s.removeItem(NONCE_SECRET_KEY);
  return idToken && nonceSecret ? { idToken, nonceSecret } : null;
}

export function clearPendingSelection(): void {
  const s = store();
  if (!s) return;
  s.removeItem(MAPPINGS_KEY);
  s.removeItem(ID_TOKEN_KEY);
  s.removeItem(NONCE_SECRET_KEY);
}
