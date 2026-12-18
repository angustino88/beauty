/**
 * Pixel mascot preferences, stored like the other UI preferences (theme, season, sidebar): a
 * `labmango:*` localStorage key, read on load and kept in sync across tabs.
 *
 * - The mascot (on by default): the pictures on error pages, the offline card and the sign-in card.
 * - The corner buddy (off by default): the mango beside the chat button. It is opt-in because a
 *   character that is always on screen competes with the work people came to do.
 */
export const PIXEL_BUDDY_STORAGE_KEY = 'labmango:pixel-buddy';
export const CORNER_BUDDY_STORAGE_KEY = 'labmango:pixel-buddy-corner';

/** The mascot is on unless the user turned it off. */
export function parsePixelBuddyPreference(raw: string | null | undefined): boolean {
  return raw !== 'off';
}

/** The corner buddy is off unless the user turned it on. */
export function parseCornerBuddyPreference(raw: string | null | undefined): boolean {
  return raw === 'on';
}

type Listener = () => void;

function createPreference(key: string, parse: (raw: string | null | undefined) => boolean) {
  const listeners = new Set<Listener>();
  let value: boolean | null = null;

  const read = (): boolean => {
    try {
      return parse(window.localStorage.getItem(key));
    } catch {
      return parse(null);
    }
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== key) return;
    value = parse(event.newValue);
    listeners.forEach((listener) => listener());
  };

  return {
    get(): boolean {
      if (value === null) value = typeof window === 'undefined' ? parse(null) : read();
      return value;
    },
    set(next: boolean): void {
      value = next;
      try {
        window.localStorage.setItem(key, next ? 'on' : 'off');
      } catch {
        // The choice still holds for this session when storage is blocked.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: Listener): () => void {
      if (listeners.size === 0 && typeof window !== 'undefined') window.addEventListener('storage', handleStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('storage', handleStorage);
      };
    },
  };
}

const mascot = createPreference(PIXEL_BUDDY_STORAGE_KEY, parsePixelBuddyPreference);
const corner = createPreference(CORNER_BUDDY_STORAGE_KEY, parseCornerBuddyPreference);

export const getPixelBuddyEnabled = mascot.get;
export const setPixelBuddyEnabled = mascot.set;
export const subscribePixelBuddy = mascot.subscribe;

export const getCornerBuddyEnabled = corner.get;
export const setCornerBuddyEnabled = corner.set;
export const subscribeCornerBuddy = corner.subscribe;
