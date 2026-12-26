/**
 * Seasonal "packs" for the app header.
 *
 * A season only decorates the header: it supplies a chip label, a code-split
 * animated stage scene, and colour tokens driven by `html[data-season]` in
 * `src/shared/styles/tokens.css`. Buttons, links and status colours across the
 * rest of the app never change with the season. Mango in the chat assistant dresses
 * to match (`usePageSeason`).
 */
export {
  SEASONS,
  getSeasonDefinition,
  isDateInRange,
  isSeasonId,
  parseSeasonPreference,
  resolveSeason,
  resolveSeasonWithPriority,
  seasonForDate,
  type SeasonOverrideSources,
} from './calendar.ts';

export type {
  MonthDay,
  SeasonController,
  SeasonDefinition,
  SeasonId,
  SeasonPack,
  SeasonPreference,
  SeasonSceneProps,
} from './types.ts';
