import { Suspense } from 'react';
import { getSeasonPack, type SeasonId } from '@/shared/season';
import styles from './AppHeader.module.css';

interface SeasonStageProps {
  seasonId: SeasonId;
  paused: boolean;
}

/**
 * Lazy-loaded animated stage between the header brand and action toolbar.
 * Only the active season's SVG and motion bundle is fetched and mounted.
 */
export function SeasonStage({ seasonId, paused }: SeasonStageProps) {
  const { Scene } = getSeasonPack(seasonId);

  return (
    <div className={styles.seasonStage} aria-hidden="true">
      <Suspense fallback={null}>
        <Scene paused={paused} />
      </Suspense>
    </div>
  );
}
