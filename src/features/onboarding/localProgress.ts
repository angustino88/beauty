import { EMPTY_PROGRESS, applyTrackAction, type TrackAction, type TrackProgress } from './progress.ts';
import type { TrackKey } from './tracks.ts';

/**
 * Progress kept in this browser while the backend has no onboarding endpoint yet (it answers 404), so the frontend
 * can ship first. Once the endpoint exists, the server copy is used and this one is ignored.
 */
type Stored = Partial<Record<TrackKey, TrackProgress>>;

const keyFor = (userId: number | null) => `labmango:onboarding:v1:${userId ?? 'anonymous'}`;

export function readLocalProgress(userId: number | null): Stored {
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return typeof parsed === 'object' && parsed !== null ? (parsed as Stored) : {};
  } catch {
    return {};
  }
}

/** Drops the browser copy once the server holds it. */
export function clearLocalProgress(userId: number | null): void {
  try {
    window.localStorage.removeItem(keyFor(userId));
  } catch {
    // Storage can be blocked; there is then nothing to drop.
  }
  cache.delete(keyFor(userId));
  listeners.forEach((listener) => listener());
}

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: Stored }>();

/** Subscribe to changes of the browser copy, from this tab or another one (for `useSyncExternalStore`). */
export function subscribeLocalProgress(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith('labmango:onboarding:v1:')) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The browser copy, the same object until it changes (a stable snapshot for `useSyncExternalStore`). */
export function localProgressSnapshot(userId: number | null): Stored {
  const key = keyFor(userId);
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  const cached = cache.get(key);
  if (cached && cached.raw === raw) return cached.value;
  const value = readLocalProgress(userId);
  cache.set(key, { raw, value });
  return value;
}

export function writeLocalProgress(userId: number | null, trackKey: TrackKey, action: TrackAction): Stored {
  const stored = readLocalProgress(userId);
  const next = { ...stored, [trackKey]: applyTrackAction(stored[trackKey] ?? EMPTY_PROGRESS, action, new Date().toISOString()) };
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
    // Storage can be blocked; progress then lasts for this page only.
  }
  cache.set(keyFor(userId), { raw: JSON.stringify(next), value: next });
  listeners.forEach((listener) => listener());
  return next;
}

const HINT_KEY = 'labmango:onboarding:hint-seen';

/** Whether the "new guide" dot on the header's guide button was already seen in this browser. */
export function readHintSeen(userId: number | null): boolean {
  try {
    return window.localStorage.getItem(`${HINT_KEY}:${userId ?? 'anonymous'}`) === '1';
  } catch {
    return true;
  }
}

export function writeHintSeen(userId: number | null): void {
  try {
    window.localStorage.setItem(`${HINT_KEY}:${userId ?? 'anonymous'}`, '1');
  } catch {
    // Nothing to do: the dot shows again next time.
  }
}
