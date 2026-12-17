/**
 * Whether the Lab Mango pixel buddy is shown. Stored like the other UI preferences (theme, season, sidebar): a
 * `labmango:*` localStorage key, read on load and kept in sync across tabs.
 */
export const PIXEL_BUDDY_STORAGE_KEY = 'labmango:pixel-buddy';

/** The mango is on unless the user turned it off. */
export function parsePixelBuddyPreference(raw: string | null | undefined): boolean {
  return raw !== 'off';
}

type Listener = () => void;
const listeners = new Set<Listener>();

function readStored(): boolean {
  try {
    return parsePixelBuddyPreference(window.localStorage.getItem(PIXEL_BUDDY_STORAGE_KEY));
  } catch {
    return true;
  }
}

let enabled: boolean | null = null;

export function getPixelBuddyEnabled(): boolean {
  if (enabled === null) enabled = typeof window === 'undefined' ? true : readStored();
  return enabled;
}

export function setPixelBuddyEnabled(next: boolean): void {
  enabled = next;
  try {
    window.localStorage.setItem(PIXEL_BUDDY_STORAGE_KEY, next ? 'on' : 'off');
  } catch {
    // The choice still holds for this session when storage is blocked.
  }
  listeners.forEach((listener) => listener());
}

function handleStorage(event: StorageEvent): void {
  if (event.key !== PIXEL_BUDDY_STORAGE_KEY) return;
  enabled = parsePixelBuddyPreference(event.newValue);
  listeners.forEach((listener) => listener());
}

export function subscribePixelBuddy(listener: Listener): () => void {
  if (listeners.size === 0 && typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}
