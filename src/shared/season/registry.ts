import { lazy } from 'react';
import { getSeasonDefinition } from './calendar';
import type { SeasonId, SeasonPack } from './types';

/**
 * Plugin registry mapping every SeasonId (4 Base Seasons + 5 Celebrations)
 * to its metadata and code-split header scene.
 */
export const SEASON_PACKS: Readonly<Record<SeasonId, SeasonPack>> = {
  spring: {
    definition: getSeasonDefinition('spring'),
    Scene: lazy(() => import('./packs/spring/SpringScene')),
  },
  summer: {
    definition: getSeasonDefinition('summer'),
    Scene: lazy(() => import('./packs/summer/SummerScene')),
  },
  autumn: {
    definition: getSeasonDefinition('autumn'),
    Scene: lazy(() => import('./packs/autumn/AutumnScene')),
  },
  winter: {
    definition: getSeasonDefinition('winter'),
    Scene: lazy(() => import('./packs/winter/WinterScene')),
  },
  'new-year': {
    definition: getSeasonDefinition('new-year'),
    Scene: lazy(() => import('./packs/new-year/NewYearScene')),
  },
  tet: {
    definition: getSeasonDefinition('tet'),
    Scene: lazy(() => import('./packs/tet/TetScene')),
  },
  'mid-autumn': {
    definition: getSeasonDefinition('mid-autumn'),
    Scene: lazy(() => import('./packs/mid-autumn/MidAutumnScene')),
  },
  halloween: {
    definition: getSeasonDefinition('halloween'),
    Scene: lazy(() => import('./packs/halloween/HalloweenScene')),
  },
  christmas: {
    definition: getSeasonDefinition('christmas'),
    Scene: lazy(() => import('./packs/christmas/ChristmasScene')),
  },
};

export function getSeasonPack(id: SeasonId): SeasonPack {
  return SEASON_PACKS[id];
}
