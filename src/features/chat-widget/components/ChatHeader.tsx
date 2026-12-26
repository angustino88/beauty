import React from 'react';
import { Badge, Button } from '@/components/ui/controls';
import { CloseOutlined, MinusOutlined } from '@/shared/icons';
import type { ChatMessageUI, ConnectionStatus } from '../types/chat';
import { useMangoMoment } from '../hooks/useMangoMoment';
import { ChatMango } from './ChatMango';
import styles from '../ChatWidget.module.css';

interface ChatHeaderProps {
  status: ConnectionStatus;
  messages: readonly ChatMessageUI[];
  isThinking: boolean;
  draft: string;
  onMinimize: () => void;
  onClose: () => void;
}

const renderStatusBadge = (status: ConnectionStatus) => {
  switch (status) {
    case 'connected':
      return <Badge className={styles.headerStatus} status="success" text="Connected" />;
    case 'connecting':
      return <Badge className={styles.headerStatus} status="info" text="Connecting..." />;
    case 'error':
      return <Badge className={styles.headerStatus} status="danger" text="Error" />;
    default:
      return <Badge className={styles.headerStatus} status="neutral" text="Offline" />;
  }
};

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  status,
  messages,
  isThinking,
  draft,
  onMinimize,
  onClose,
}) => {
  const moment = useMangoMoment({ status, messages, isThinking, draft });

  return (
    <div className={styles.header}>
      <div className={styles.headerLeft}>
        <ChatMango moment={moment} />
        <div className={styles.headerText}>
          <span className={styles.title}>LabMango Assistant</span>
          {renderStatusBadge(status)}
        </div>
      </div>
      <div className={styles.headerRight}>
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
};
