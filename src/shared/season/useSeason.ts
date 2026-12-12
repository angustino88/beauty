import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  parseSeasonPreference,
  resolveSeasonWithPriority,
  seasonForDate,
} from './calendar';
import type { SeasonController, SeasonDefinition, SeasonPreference } from './types';

const SEASON_STORAGE_KEY = 'labmango:season';
const MOTION_STORAGE_KEY = 'labmango:season-motion';

function readStoredPreference(): SeasonPreference {
  try {
    const raw = window.localStorage.getItem(SEASON_STORAGE_KEY);
    return parseSeasonPreference(raw) ?? 'auto';
  } catch {
    return 'auto';
  }
}

function readStoredMotionEnabled(): boolean {
  try {
    return window.localStorage.getItem(MOTION_STORAGE_KEY) !== 'paused';
  } catch {
    return true;
  }
}

function readQuerySeason(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('season');
  } catch {
    return null;
  }
}

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Full seasonal header controller.
 *
 * Resolution priority:
 *   1. URL `?season=<id|none|auto>` (convenient for QA & preview links)
 *   2. User preference saved in localStorage (via the header switcher)
 *   3. Deployment pin via `VITE_SEASON`
 *   4. Automatic calendar window
 *
 * Mirrors the active season to `html[data-season]` so `--lm-season-*` tokens switch.
 */
export function useSeasonController(): SeasonController {
  const [preference, setPreferenceState] = useState<SeasonPreference>(readStoredPreference);
  const [animationsEnabled, setAnimationsEnabledState] = useState<boolean>(readStoredMotionEnabled);
  const [reducedMotion, setReducedMotion] = useState<boolean>(readPrefersReducedMotion);

  const [mountDate] = useState<Date>(() => new Date());
  const querySeason = useMemo(() => readQuerySeason(), []);
  const envSeason = import.meta.env.VITE_SEASON as string | undefined;

  const calendarSeason = useMemo(() => seasonForDate(mountDate), [mountDate]);

  const season = useMemo(
    () =>
      resolveSeasonWithPriority(mountDate, {
        query: querySeason,
        stored: preference,
        env: envSeason,
      }),
    [mountDate, querySeason, preference, envSeason],
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (season) root.dataset.season = season.id;
    else delete root.dataset.season;
    return () => {
      delete root.dataset.season;
    };
  }, [season]);

  const setPreference = useCallback((next: SeasonPreference) => {
    setPreferenceState(next);
    try {
      if (next === 'auto') window.localStorage.removeItem(SEASON_STORAGE_KEY);
      else window.localStorage.setItem(SEASON_STORAGE_KEY, next);
    } catch {
      // Preference still updates for the current session if storage is blocked.
    }
  }, []);

  const setAnimationsEnabled = useCallback((enabled: boolean) => {
    setAnimationsEnabledState(enabled);
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, enabled ? 'on' : 'paused');
    } catch {
      // Motion preference still updates for the current session.
    }
  }, []);

  return {
    season,
    preference,
    setPreference,
    animationsEnabled: animationsEnabled && !reducedMotion,
    setAnimationsEnabled,
    reducedMotion,
    calendarSeason,
  };
}

/** Convenience hook returning only the active SeasonDefinition (or null off-season). */
export function useSeason(): SeasonDefinition | null {
  return useSeasonController().season;
}
