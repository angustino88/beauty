import React from 'react';
import { usePageSeason } from '@/shared/season';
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
  const avatar = season ? `/mango-avatar-${season}` : '/mango-avatar';

  return (
    <button
      className={`${styles.floatingButton} ${isMinimized ? styles.floatingButtonActive : ''}`}
      onClick={isMinimized ? onRestore : onOpen}
      aria-label="Open LabMango assistant"
      type="button"
    >
      {/* The pixel mango, dressed for the header's season; on hover or keyboard focus it smiles and waves. The button's label names it. */}
      <span className={styles.floatingImgClip}>
        <img src={`${avatar}.svg`} alt="" width={24} height={24} className={styles.floatingBotImg} />
        <img src={`${avatar}-hi.svg`} alt="" width={24} height={24} className={styles.floatingBotImgHi} />
      </span>
      {isMinimized && <span className={styles.activeDot} />}
    </button>
  );
};
