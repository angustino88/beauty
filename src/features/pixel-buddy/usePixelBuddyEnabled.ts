import { useSyncExternalStore } from 'react';
import { getCornerBuddyEnabled, getPixelBuddyEnabled, subscribeCornerBuddy, subscribePixelBuddy } from './buddyPrefs';

/** True while the user keeps the pixel mascot switched on. */
export function usePixelBuddyEnabled(): boolean {
  return useSyncExternalStore(subscribePixelBuddy, getPixelBuddyEnabled, () => true);
}

/** True when the user has opted in to the corner buddy (and has not switched the mascot off). */
export function useCornerBuddyEnabled(): boolean {
  const mascot = usePixelBuddyEnabled();
  const corner = useSyncExternalStore(subscribeCornerBuddy, getCornerBuddyEnabled, () => false);
  return mascot && corner;
}
