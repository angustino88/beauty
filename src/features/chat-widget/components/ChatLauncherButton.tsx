import React from 'react';
import { usePageSeason } from '@/shared/season';
import { MangoCharacter } from './MangoCharacter';
import styles from '../ChatWidget.module.css';

interface ChatLauncherButtonProps {
  isMinimized: boolean;
  onOpen: () => void;
  onRestore: () => void;
}

export const ChatLauncherButton: React.FC<ChatLauncherButtonProps> = ({
  isMinimized,
  onOpen,
  onRestore,
}) => {
  const season = usePageSeason();

  return (
    <button
      className={`${styles.floatingButton} ${isMinimized ? styles.floatingButtonActive : ''}`}
      onClick={isMinimized ? onRestore : onOpen}
      aria-label="Open LabMango assistant"
      type="button"
    >
      {/* Mango, dressed for the header's season; on hover or keyboard focus it waves. The button's label names it. */}
      <span className={styles.floatingImgClip}>
        <MangoCharacter pose="listen" season={season} size={46} className={styles.floatingBotImg} />
        <MangoCharacter pose="wave" season={season} size={46} className={styles.floatingBotImgHi} />
      </span>
      {isMinimized && <span className={styles.activeDot} />}
    </button>
  );
};
