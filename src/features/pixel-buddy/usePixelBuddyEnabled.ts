import { useSyncExternalStore } from 'react';
import { getPixelBuddyEnabled, subscribePixelBuddy } from './buddyPrefs';

/** True while the user keeps the mango switched on. */
export function usePixelBuddyEnabled(): boolean {
  return useSyncExternalStore(subscribePixelBuddy, getPixelBuddyEnabled, () => true);
}
