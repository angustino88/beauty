import React from 'react';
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
}) => (
  <button
    className={`${styles.floatingButton} ${isMinimized ? styles.floatingButtonActive : ''}`}
    onClick={isMinimized ? onRestore : onOpen}
    aria-label="Open LabMango Assistant"
    type="button"
  >
    {/* The pixel mango; on hover or keyboard focus it smiles and waves. The button's label names it. */}
    <span className={styles.floatingImgClip}>
      <img src="/mango-avatar.svg" alt="" width={24} height={24} className={styles.floatingBotImg} />
      <img src="/mango-avatar-hi.svg" alt="" width={24} height={24} className={styles.floatingBotImgHi} />
    </span>
    {isMinimized && <span className={styles.activeDot} />}
  </button>
);
