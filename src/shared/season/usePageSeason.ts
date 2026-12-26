import { useSyncExternalStore } from 'react';
import { isSeasonId } from './calendar';
import type { SeasonId } from './types';

function subscribe(onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-season'] });
  return () => observer.disconnect();
}

function readPageSeason(): SeasonId | null {
  const season = document.documentElement.dataset.season;
  return season && isSeasonId(season) ? season : null;
}

/**
 * The season the header is showing, for anything outside the header that dresses to match. It follows the switcher
 * at once. `useSeasonController` belongs to the header alone: a second one would keep its own copy of the choice.
 */
export function usePageSeason(): SeasonId | null {
  return useSyncExternalStore(subscribe, readPageSeason, () => null);
}
