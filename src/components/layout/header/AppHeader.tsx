import { Layout, Tooltip } from '@/components/ui/controls';
import { MessageSquarePlus, Moon, Sun } from 'lucide-react';
import React, { Suspense, lazy, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { CompanyMark, LogoLabMango } from '@/components/svg';
import { useSeasonController } from '@/shared/season';
import { useTheme } from '@/shared/theme/ThemeContext';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { GuideMenu } from '@/features/onboarding/components/GuideMenu';
import { SeasonBadge } from './SeasonBadge';
import { SeasonStage } from './SeasonStage';
import { SeasonSwitcher } from './SeasonSwitcher';
import styles from './AppHeader.module.css';

const { Header } = Layout;
const GameLauncher = lazy(() => import('@/features/games/GameLauncher'));
const FeedbackModal = lazy(() => import('@/features/service-desk/components/FeedbackModal'));

/**
 * Application header: brand lockup, seasonal badge + code-split animated stage,
 * cohesive utility menu rail (notifications, service desk/feedback, seasonal theme
 * switcher, dark/light toggle), and the company name.
 */
const AppHeader = () => {
  const [showGame, setShowGame] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const seasonController = useSeasonController();
  const { season, animationsEnabled } = seasonController;
  const themeLabel = `Switch to ${isDark ? 'light' : 'dark'} mode`;

  return (
    <Header className={`${styles.header} ${season ? styles.headerInSeason : ''}`}>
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
          <span className="tw:contents" data-tour="header-notifications">
            <NotificationBell className={styles.headerIconButton} />
          </span>
          <GuideMenu className={styles.headerIconButton} />
          <Tooltip title="Support & feedback">
            <button
              type="button"
              className={styles.headerIconButton}
              onClick={() => setShowFeedback(true)}
              aria-label="Open support and feedback"
              data-tour="header-support"
            >
              <MessageSquarePlus size={16} />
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
              data-tour="header-theme"
            >
              {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>
          </Tooltip>
        </div>
        <span className={styles.partnerLogo}>
          <CompanyMark />
        </span>
      </div>

      {showGame && (
        <Suspense fallback={null}>
          <GameLauncher onClose={() => setShowGame(false)} />
        </Suspense>
      )}

      {showFeedback && (
        <Suspense fallback={null}>
          <FeedbackModal
            open={showFeedback}
            onClose={() => setShowFeedback(false)}
          />
        </Suspense>
      )}
    </Header>
  );
};

export default React.memo(AppHeader);
