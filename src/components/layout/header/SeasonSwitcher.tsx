import { Popover, Switch } from '@/components/ui/controls';
import { Calendar, Check, EyeOff, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  SEASONS,
  type SeasonController,
  type SeasonDefinition,
  type SeasonPreference,
} from '@/shared/season';
import { SEASON_OPTION_ICONS } from './seasonIcons';
import styles from './AppHeader.module.css';

interface SeasonSwitcherProps {
  controller: SeasonController;
}

const BASE_SEASONS = SEASONS.filter((item) => item.category === 'season');
const CELEBRATIONS = SEASONS.filter((item) => item.category === 'celebration');

/**
 * Categorized 2-column seasonal theme picker popover:
 *   - Mode pills: Auto (calendar with exact Lunar windows) vs Minimal (off)
 *   - Seasons (4): Spring, Summer, Autumn, Winter
 *   - Celebrations (5): New Year, Tết Holiday, Mid-Autumn, Halloween, Christmas
 *   - Motion toggle: Pause/Play header animations
 */
export function SeasonSwitcher({ controller }: SeasonSwitcherProps) {
  const [open, setOpen] = useState(false);
  const {
    season,
    preference,
    setPreference,
    animationsEnabled,
    setAnimationsEnabled,
    reducedMotion,
    calendarSeason,
  } = controller;

  const renderCard = (item: SeasonDefinition) => {
    const selected = preference === item.id;
    return (
      <button
        key={item.id}
        type="button"
        role="radio"
        aria-checked={selected}
        data-selected={selected}
        className={styles.switcherCard}
        onClick={() => setPreference(item.id)}
        title={item.tagline}
      >
        <span
          className={styles.switcherCardIcon}
          style={{ color: item.accent }}
          aria-hidden="true"
        >
          {SEASON_OPTION_ICONS[item.id]}
        </span>
        <span className={styles.switcherCardName}>{item.label}</span>
        {selected ? (
          <Check size={13} className={styles.switcherCheck} aria-hidden="true" />
        ) : (
          <span
            className={styles.switcherDot}
            style={{ backgroundColor: item.accent }}
            aria-hidden="true"
          />
        )}
      </button>
    );
  };

  const handleSelectMode = (value: SeasonPreference) => {
    setPreference(value);
  };

  const panel = (
    <div className={styles.switcherPanel} role="dialog" aria-label="Header seasonal theme">
      <div className={styles.switcherHeader}>
        <div className={styles.switcherHeading}>
          <span className={styles.switcherTitle}>Header Theme</span>
          <span className={styles.switcherSubtitle}>
            {season ? season.tagline : 'Neutral Lab Mango surface'}
          </span>
        </div>
        <span className={styles.switcherMeta}>
          {preference === 'auto' ? 'Auto' : 'Pinned'}
        </span>
      </div>

      {/* Mode quick pills: Auto (Calendar) vs Minimal (Off) */}
      <div className={styles.switcherQuickRow} role="radiogroup" aria-label="Mode">
        <button
          type="button"
          role="radio"
          aria-checked={preference === 'auto'}
          data-selected={preference === 'auto'}
          className={styles.switcherQuickBtn}
          onClick={() => handleSelectMode('auto')}
        >
          <Calendar size={13} aria-hidden="true" />
          <span>Auto</span>
          {calendarSeason ? (
            <span className={styles.switcherQuickSub}>· {calendarSeason.label}</span>
          ) : null}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={preference === 'none'}
          data-selected={preference === 'none'}
          className={styles.switcherQuickBtn}
          onClick={() => handleSelectMode('none')}
        >
          <EyeOff size={13} aria-hidden="true" />
          <span>Minimal</span>
        </button>
      </div>

      {/* Group 1: Natural Seasons */}
      <div className={styles.switcherSectionLabel}>Seasons</div>
      <div className={styles.switcherGrid} role="radiogroup" aria-label="Seasons">
        {BASE_SEASONS.map(renderCard)}
      </div>

      {/* Group 2: Cultural & Global Celebrations */}
      <div className={styles.switcherSectionLabel}>Celebrations</div>
      <div className={styles.switcherGrid} role="radiogroup" aria-label="Celebrations">
        {CELEBRATIONS.map(renderCard)}
      </div>

      <div className={styles.switcherDivider} />

      <div className={styles.switcherMotionRow}>
        <div className={styles.switcherMotionLabel}>
          <span className={styles.switcherMotionTitle}>Header animations</span>
          <span className={styles.switcherMotionHint}>
            {reducedMotion
              ? 'Paused by system reduced-motion'
              : animationsEnabled
                ? 'Smooth 60fps ambient motion'
                : 'Paused in composed still frame'}
          </span>
        </div>
        <Switch
          size="small"
          checked={animationsEnabled}
          disabled={reducedMotion || !season}
          aria-label="Toggle header animations"
          onChange={(checked) => setAnimationsEnabled(checked)}
        />
      </div>
    </div>
  );

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomRight"
      arrow={false}
      destroyOnHidden
      styles={{ container: { padding: 0 } }}
      content={panel}
    >
      {/* A Tooltip here would swallow the Popover's click: it does not pass the trigger's handlers on. */}
      <button
        type="button"
        className={`${styles.headerIconButton} ${season ? styles.seasonSwitcherActive : ''}`}
        aria-label="Header theme"
        title={open ? undefined : 'Header theme'}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Sparkles size={14} />
      </button>
    </Popover>
  );
}
