import { Tooltip } from 'antd';
import type { SeasonDefinition } from '@/shared/season';
import { SEASON_BADGE_ICONS } from './seasonIcons';
import styles from './AppHeader.module.css';

interface SeasonBadgeProps {
  season: SeasonDefinition;
  /** Hidden Easter-egg trigger to launch the mini game without exposing a game icon. */
  onActivateEasterEgg: () => void;
}

/**
 * Refined seasonal emblem pill separated from the brand lockup by a hairline divider.
 * Keeps the mini-game completely hidden behind a quiet click interaction.
 */
export function SeasonBadge({ season, onActivateEasterEgg }: SeasonBadgeProps) {
  return (
    <div className={styles.seasonBadgeWrap}>
      <span className={styles.brandDivider} aria-hidden="true" />
      <Tooltip title={season.tagline}>
        <button
          type="button"
          className={styles.seasonChip}
          onClick={onActivateEasterEgg}
          aria-label={season.label}
        >
          <span className={styles.seasonChipIcon} aria-hidden="true">
            {SEASON_BADGE_ICONS[season.id]}
          </span>
          <span className={styles.seasonChipLabel}>{season.label}</span>
        </button>
      </Tooltip>
    </div>
  );
}
