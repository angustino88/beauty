import { Layout, Tooltip } from 'antd';
import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { MessageSquarePlus } from 'lucide-react';
import React, { Suspense, lazy, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LogoBosch, LogoLabMango } from '@/components/svg';
import { useSeasonController } from '@/shared/season';
import { useTheme } from '@/shared/theme/ThemeContext';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { SeasonBadge } from './SeasonBadge';
import { SeasonStage } from './SeasonStage';
import { SeasonSwitcher } from './SeasonSwitcher';
import styles from './AppHeader.module.css';

const { Header: AntHeader } = Layout;
const GameLauncher = lazy(() => import('@/features/games/GameLauncher'));
const FeedbackSupportModal = lazy(() => import('@/features/lab-support/components/FeedbackSupportModal'));

/**
 * Application header: brand lockup, seasonal badge + code-split animated stage,
 * cohesive utility menu rail (notifications, support/feedback, seasonal theme
 * switcher, dark/light toggle), and partner logo.
 */
const AppHeader = () => {
  const [showGame, setShowGame] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const seasonController = useSeasonController();
  const { season, animationsEnabled } = seasonController;
  const themeLabel = `Switch to ${isDark ? 'light' : 'dark'} mode`;

  return (
    <AntHeader className={`${styles.header} ${season ? styles.headerInSeason : ''}`}>
      <div className={styles.brandGroup}>
        <NavLink to="/" className={styles.brand} aria-label="Lab Mango home">
          <LogoLabMango />
          <span className={styles.appTitle}>Lab Mango</span>
        </NavLink>

        {season ? (
          <SeasonBadge season={season} onActivateEasterEgg={() => setShowGame(true)} />
        ) : null}
      </div>

      {season ? (
        <SeasonStage seasonId={season.id} paused={!animationsEnabled} />
      ) : (
        <div className={styles.headerSpacer} />
      )}

      <div className={styles.headerActions}>
        <div className={styles.utilityRail} role="toolbar" aria-label="Header actions">
          <NotificationBell className={styles.headerIconButton} />
          <Tooltip title="Support & Feedback">
            <button
              type="button"
              className={styles.headerIconButton}
              onClick={() => setShowFeedback(true)}
              aria-label="Open Support and Feedback"
            >
              <MessageSquarePlus size={15} />
            </button>
          </Tooltip>
          <span className={styles.railDivider} aria-hidden="true" />
          <SeasonSwitcher controller={seasonController} />
          <Tooltip title={themeLabel}>
            <button
              type="button"
              className={styles.headerIconButton}
              onClick={toggleTheme}
              aria-label={themeLabel}
              aria-pressed={isDark}
            >
              {isDark ? <SunOutlined /> : <MoonOutlined />}
            </button>
          </Tooltip>
        </div>
        <span className={styles.partnerLogo}>
          <LogoBosch />
        </span>
      </div>

      {showGame && (
        <Suspense fallback={null}>
          <GameLauncher onClose={() => setShowGame(false)} />
        </Suspense>
      )}

      {showFeedback && (
        <Suspense fallback={null}>
          <FeedbackSupportModal
            open={showFeedback}
            onClose={() => setShowFeedback(false)}
          />
        </Suspense>
      )}
    </AntHeader>
  );
};

export default React.memo(AppHeader);
