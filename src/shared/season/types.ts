import type { ComponentType, LazyExoticComponent } from 'react';

/**
 * Supported seasonal header themes.
 * Adding a new season requires:
 *  1. Adding its id to `SeasonId` here.
 *  2. Defining its calendar entry in `src/shared/season/calendar.ts`.
 *  3. Creating a self-contained pack folder under `src/shared/season/packs/<id>/`
 *     and registering its lazy scene in `src/shared/season/registry.ts`.
 *  4. Adding its `html[data-season='<id>']` token block in `src/shared/styles/tokens.css`.
 *  5. Drawing Mango's outfit for it in `scripts/pixel-art/mango/outfits.mjs` (see `src/features/pixel-buddy/README.md`).
 */
export type SeasonId =
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'new-year'
  | 'tet'
  | 'mid-autumn'
  | 'halloween'
  | 'christmas';

export type SeasonCategory = 'season' | 'celebration';

/** User or deployment selection value for the seasonal header. */
export type SeasonPreference = SeasonId | 'auto' | 'none';

/** Month (1–12) and day (1–31) tuple for repeating yearly schedules. */
export type MonthDay = readonly [month: number, day: number];

export interface SeasonDefinition {
  id: SeasonId;
  /** Distinguishes year-round natural seasons from time-boxed holiday celebrations. */
  category: SeasonCategory;
  /** Pill text displayed on the header chip. */
  label: string;
  /** Human-readable name shown in the seasonal theme switcher. */
  name: string;
  /** Short subtitle shown in tooltips and switcher options. */
  tagline: string;
  /** Accent hex used for preview icons & dots in the theme picker. */
  accent: string;
  /** Inclusive [month, day] default window (celebrations may also resolve dynamically by lunar year). */
  from: MonthDay;
  to: MonthDay;
}

export interface SeasonSceneProps {
  /** True when user paused header animations or OS requests reduced motion. */
  paused: boolean;
}

export interface SeasonPack {
  definition: SeasonDefinition;
  /** Code-split header stage component so off-season art is never downloaded. */
  Scene: LazyExoticComponent<ComponentType<SeasonSceneProps>>;
}

export interface SeasonController {
  /** Currently active season, or null when off-season / turned off. */
  season: SeasonDefinition | null;
  /** Active user preference ('auto' follows calendar / VITE_SEASON). */
  preference: SeasonPreference;
  /** Update the user preference (persisted to localStorage). */
  setPreference: (next: SeasonPreference) => void;
  /** Whether seasonal header animations are currently playing. */
  animationsEnabled: boolean;
  /** Toggle seasonal header animations on or off (persisted to localStorage). */
  setAnimationsEnabled: (enabled: boolean) => void;
  /** True when the OS prefers reduced motion. */
  reducedMotion: boolean;
  /** Season that would be active purely from today's calendar date. */
  calendarSeason: SeasonDefinition | null;
}
