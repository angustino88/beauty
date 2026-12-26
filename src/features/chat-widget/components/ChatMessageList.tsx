import React from 'react';
import { CheckCircleOutlined } from '@/shared/icons';
import { Divider, Spin } from '@/components/ui/controls';
import type { ChatMessageUI, ConnectionStatus } from '../types/chat';
import { ChatReply } from './ChatReply';
import styles from '../ChatWidget.module.css';

interface AgentStatus {
  status: string;
}

interface ChatMessageListProps {
  status: ConnectionStatus;
  messages: ChatMessageUI[];
  agentStatus: AgentStatus | null;
  listRef: React.RefObject<HTMLDivElement | null>;
  endRef: React.RefObject<HTMLDivElement | null>;
  /** Shown under the last message. */
  children?: React.ReactNode;
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  status,
  messages,
  agentStatus,
  listRef,
  endRef,
  children,
}) => (
  <div className={styles.messageList} ref={listRef} role="log" aria-label="Conversation">
    {status === 'connecting' && (
      <div className={styles.loadingContainer}>
        <Spin description="Connecting..." />
      </div>
    )}

    {messages.map((msg) => (
      <React.Fragment key={msg.id}>
        <div
          className={`${styles.message} ${
            msg.sender === 'user' ? styles.userMessage : styles.botMessage
          }`}
        >
          <div className={styles.messageContent}>
            {msg.sender === 'bot' ? <ChatReply text={msg.text} /> : msg.text}
          </div>
        </div>

        {msg.isComplete && (
          <Divider className={styles.completeDivider}>
            <CheckCircleOutlined /> Resolved
          </Divider>
        )}
      </React.Fragment>
    ))}

    {agentStatus && (
      <div className={styles.thinkingRow}>
        <div className={styles.dots}>
          <span />
          <span />
          <span />
        </div>
        <span className={styles.thinkingText}>{agentStatus.status}</span>
      </div>
    )}

    {children}

    <div ref={endRef} />
  </div>
);
