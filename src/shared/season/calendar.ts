import type { MonthDay, SeasonDefinition, SeasonId, SeasonPreference } from './types.ts';

/**
 * Curated enterprise seasonal theme catalog:
 *   - 4 Base Seasons (Spring, Summer, Autumn, Winter) provide year-round continuity.
 *   - 5 Cultural & Global Celebrations (New Year, Tết Holiday, Mid-Autumn, Halloween,
 *     Christmas) automatically overlay the base season during their real event windows.
 */
export const SEASONS: readonly SeasonDefinition[] = [
  // Base natural seasons (always available as serene corporate-safe themes)
  {
    id: 'spring',
    category: 'season',
    label: 'Spring',
    name: 'Spring Sakura',
    tagline: 'Gliding swallows & cherry blossoms',
    accent: '#f27ea9',
    from: [3, 1],
    to: [5, 31],
  },
  {
    id: 'summer',
    category: 'season',
    label: 'Summer',
    name: 'Summer Coast',
    tagline: 'Cruising yacht, leaping dolphin & waves',
    accent: '#2ec4e0',
    from: [6, 1],
    to: [8, 31],
  },
  {
    id: 'autumn',
    category: 'season',
    label: 'Autumn',
    name: 'Golden Autumn',
    tagline: 'Leaping red fox & tumbling maple leaves',
    accent: '#e67640',
    from: [9, 1],
    to: [11, 30],
  },
  {
    id: 'winter',
    category: 'season',
    label: 'Winter',
    name: 'Nordic Winter',
    tagline: 'Arctic polar bear, ice floe & frost aurora',
    accent: '#5cb3f2',
    from: [12, 1],
    to: [2, 29],
  },

  // Time-boxed celebrations (higher priority than base seasons in auto calendar mode)
  {
    id: 'new-year',
    category: 'celebration',
    label: 'New Year',
    name: 'New Year',
    tagline: 'Champagne fireworks & shooting stars',
    accent: '#f4ca5c',
    from: [12, 28],
    to: [1, 5],
  },
  {
    id: 'tet',
    category: 'celebration',
    label: 'Tết Holiday',
    name: 'Tết Holiday',
    tagline: 'Golden dragon, palace lanterns & blossoms',
    accent: '#eb5861',
    from: [1, 20],
    to: [2, 20],
  },
  {
    id: 'mid-autumn',
    category: 'celebration',
    label: 'Mid-Autumn',
    name: 'Mid-Autumn',
    tagline: 'Harvest moon, Jade Rabbit & star lantern',
    accent: '#f6cd72',
    from: [9, 10],
    to: [10, 5],
  },
  {
    id: 'halloween',
    category: 'celebration',
    label: 'Halloween',
    name: 'Halloween',
    tagline: 'Moonlit flight, bats & glowing stardust',
    accent: '#f58235',
    from: [10, 24],
    to: [11, 1],
  },
  {
    id: 'christmas',
    category: 'celebration',
    label: 'Christmas',
    name: 'Christmas',
    tagline: 'Santa sleigh, aurora & winter snowfall',
    accent: '#34b872',
    from: [12, 1],
    to: [12, 27],
  },
];

/** Exact Gregorian [month, day] dates for Lunar New Year (Mùng 1 Tết), 2025–2035. */
const TET_DATES: Readonly<Record<number, MonthDay>> = {
  2025: [1, 29],
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
};

/** Exact Gregorian [month, day] dates for Mid-Autumn Festival (Rằm tháng 8), 2025–2035. */
const MID_AUTUMN_DATES: Readonly<Record<number, MonthDay>> = {
  2025: [10, 6],
  2026: [9, 25],
  2027: [9, 15],
  2028: [10, 3],
  2029: [9, 22],
  2030: [9, 12],
  2031: [10, 1],
  2032: [9, 19],
  2033: [9, 8],
  2034: [9, 27],
  2035: [9, 16],
};

const SEASON_BY_ID: ReadonlyMap<SeasonId, SeasonDefinition> = new Map(
  SEASONS.map((season) => [season.id, season]),
);

const BASE_SEASONS = SEASONS.filter((s) => s.category === 'season');
const CELEBRATIONS = SEASONS.filter((s) => s.category === 'celebration');

const ordinal = (month: number, day: number) => month * 100 + day;

export function isSeasonId(value: string): value is SeasonId {
  return SEASON_BY_ID.has(value as SeasonId);
}

export function getSeasonDefinition(id: SeasonId): SeasonDefinition {
  return SEASON_BY_ID.get(id)!;
}

/**
 * Checks whether `date` falls inside an inclusive yearly `[from, to]` window.
 * Supports year-wrapping ranges such as `[12, 28]` -> `[1, 5]`.
 */
export function isDateInRange(date: Date, from: MonthDay, to: MonthDay): boolean {
  const today = ordinal(date.getMonth() + 1, date.getDate());
  const start = ordinal(from[0], from[1]);
  const end = ordinal(to[0], to[1]);
  if (start <= end) {
    return today >= start && today <= end;
  }
  return today >= start || today <= end;
}

function isWithinDayWindow(date: Date, center: MonthDay, daysBefore: number, daysAfter: number): boolean {
  const year = date.getFullYear();
  const target = Date.UTC(year, center[0] - 1, center[1]);
  const current = Date.UTC(year, date.getMonth(), date.getDate());
  const diffDays = (current - target) / 86_400_000;
  return diffDays >= -daysBefore && diffDays <= daysAfter;
}

function matchesCelebration(date: Date, celebration: SeasonDefinition): boolean {
  const year = date.getFullYear();
  if (celebration.id === 'tet' && TET_DATES[year]) {
    return isWithinDayWindow(date, TET_DATES[year], 10, 7);
  }
  if (celebration.id === 'mid-autumn' && MID_AUTUMN_DATES[year]) {
    return isWithinDayWindow(date, MID_AUTUMN_DATES[year], 10, 2);
  }
  return isDateInRange(date, celebration.from, celebration.to);
}

/**
 * Resolves the calendar theme for `date`:
 *   1. Active celebration window (exact lunar dates for Tết & Mid-Autumn, plus New Year, Halloween, Christmas).
 *   2. Otherwise the natural base season (Spring, Summer, Autumn, Winter).
 */
export function seasonForDate(date: Date): SeasonDefinition | null {
  const activeCelebration = CELEBRATIONS.find((item) => matchesCelebration(date, item));
  if (activeCelebration) return activeCelebration;
  return BASE_SEASONS.find(({ from, to }) => isDateInRange(date, from, to)) ?? null;
}

/** Parses raw input (query param, localStorage, env) into a typed preference, or null if unrecognized. */
export function parseSeasonPreference(raw?: string | null): SeasonPreference | null {
  const key = raw?.trim().toLowerCase();
  if (!key) return null;
  if (key === 'auto') return 'auto';
  if (key === 'none' || key === 'off') return 'none';
  if (isSeasonId(key)) return key;
  return null;
}

/**
 * Applies a single override on top of the calendar: a season id pins that season,
 * "none" / "off" turns decoration off, anything else (including "auto") follows the date.
 */
export function resolveSeason(date: Date, override?: string | null): SeasonDefinition | null {
  const parsed = parseSeasonPreference(override);
  if (parsed === 'none') return null;
  if (parsed && parsed !== 'auto') return SEASON_BY_ID.get(parsed) ?? null;
  return seasonForDate(date);
}

export interface SeasonOverrideSources {
  /** Highest priority: URL query parameter (`?season=...`), handy for sharing/QA. */
  query?: string | null;
  /** User preference persisted in localStorage. */
  stored?: string | null;
  /** Deployment pin via `VITE_SEASON`. */
  env?: string | null;
}

/**
 * Resolves the active season across layered override sources:
 *   URL query param > user preference > VITE_SEASON > calendar schedule.
 * An explicit `'auto'` at a higher layer defers to the next layer down (or calendar).
 */
export function resolveSeasonWithPriority(
  date: Date,
  sources: SeasonOverrideSources,
): SeasonDefinition | null {
  const ordered = [sources.query, sources.stored, sources.env];
  for (const raw of ordered) {
    const parsed = parseSeasonPreference(raw);
    if (parsed === 'none') return null;
    if (parsed && parsed !== 'auto') return SEASON_BY_ID.get(parsed) ?? null;
  }
  return seasonForDate(date);
}
