import React from 'react';
import { Badge, Button } from '@/components/ui/controls';
import { CloseOutlined, MinusOutlined } from '@/shared/icons';
import type { ConnectionStatus } from '../types/chat';
import styles from '../ChatWidget.module.css';

interface ChatHeaderProps {
  status: ConnectionStatus;
  onMinimize: () => void;
  onClose: () => void;
}

const renderStatusBadge = (status: ConnectionStatus) => {
  switch (status) {
    case 'connected':
      return <Badge status="success" text="Connected" />;
    case 'connecting':
      return <Badge status="processing" text="Connecting..." />;
    case 'error':
      return <Badge status="error" text="Error" />;
    default:
      return <Badge status="default" text="Offline" />;
  }
};

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  status,
  onMinimize,
  onClose,
}) => (
  <div className={styles.header}>
    <div className={styles.headerLeft}>
      <span className={styles.botAvatar}>
        <img src="/mango-avatar.svg" alt="" width={24} height={24} />
      </span>
      <span className={styles.title}>LabMango Assistant</span>
    </div>
    <div className={styles.headerRight}>
      {renderStatusBadge(status)}
      <Button
        type="text"
        icon={<MinusOutlined />}
        onClick={onMinimize}
        className={styles.headerIconButton}
        aria-label="Minimize"
      />
      <Button
        type="text"
        icon={<CloseOutlined />}
        onClick={onClose}
        className={styles.headerIconButton}
        aria-label="Close"
      />
    </div>
  </div>
);
