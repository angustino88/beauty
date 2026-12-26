import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input } from '@/components/ui/controls';
import { MenuOutlined, SendOutlined } from '@/shared/icons';
import { useChatWebSocket } from './hooks/useChatWebSocket';
import styles from './ChatWidget.module.css';
import {
  MAX_MESSAGE_CHARS,
  SLASH_COMMANDS,
  type SlashCommand,
} from './constants';
import { ChatLauncherButton } from './components/ChatLauncherButton';
import { ChatHeader } from './components/ChatHeader';
import { ChatMessageList } from './components/ChatMessageList';
import { ChatChoices } from './components/ChatChoices';
import { ChatQuickActions } from './components/ChatQuickActions';
import { ChatCommandMenu } from './components/ChatCommandMenu';
import { InlineAlert } from '@/shared/notifications';
import { resolveChatbotWsUrl } from '@/shared/config/env';

export const ChatWidget: React.FC = () => {
  if (!resolveChatbotWsUrl()) return null;
  return <ConfiguredChatWidget />;
};

const ConfiguredChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [showCmdMenu, setShowCmdMenu] = useState(false);
  const [forceShowMenu, setForceShowMenu] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    status,
    error,
    choices,
    inputLocked,
    agentStatus,
    connect,
    reconnect,
    disconnect,
    sendText,
  } = useChatWebSocket({
    onExit: () => {
      setIsMinimized(false);
      setIsOpen(false);
    },
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, agentStatus]);

  const isVisible = isOpen && !isMinimized;
  useEffect(() => {
    if (isVisible && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [isVisible]);

  const handleOpen = () => {
    setIsOpen(true);
    setIsMinimized(false);
    connect();
  };

  const handleRestore = () => setIsMinimized(false);
  const handleMinimize = () => setIsMinimized(true);

  const handleClose = () => {
    disconnect();
    setIsMinimized(false);
    setIsOpen(false);
  };

  const filteredCmds = useMemo(() => {
    if (!showCmdMenu) return [];
    // Opened with the button, the menu lists every command whatever is typed.
    if (!inputValue.startsWith('/')) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter((c) =>
      c.command.startsWith(inputValue.toLowerCase()));
  }, [showCmdMenu, inputValue]);

  const hasUserMessage = useMemo(
    () => messages.some((msg) => msg.sender === 'user'),
    [messages],
  );

  const lastMessage = messages[messages.length - 1];
  const showQuickActions =
    status === 'connected'
    && agentStatus === null
    && lastMessage?.sender !== 'user'
    && (!hasUserMessage || forceShowMenu)
    && (!choices || choices.length === 0);

  const executeCmd = (cmd: SlashCommand) => {
    setShowCmdMenu(false);
    if (inputValue.startsWith('/')) setInputValue('');
    setForceShowMenu(cmd.command === '/menu');
    sendText(cmd.command);
  };

  const handleInputChange = (value: string) => {
    setInputValue(value);
    setShowCmdMenu(value.startsWith('/') && !value.includes('\n'));
  };

  const handleSend = () => {
    const text = inputValue.trim();
    if (!text || inputLocked) return;
    setShowCmdMenu(false);
    setForceShowMenu(text.toLowerCase() === '/menu');
    sendText(text);
    setInputValue('');
  };

  const handleChoiceSend = (text: string) => {
    setShowCmdMenu(false);
    setForceShowMenu(false);
    sendText(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && showCmdMenu) {
      setShowCmdMenu(false);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (showCmdMenu && inputValue.startsWith('/') && filteredCmds.length > 0) {
        executeCmd(filteredCmds[0]);
      } else {
        handleSend();
      }
    }
  };

  if (!isOpen || isMinimized) {
    return (
      <ChatLauncherButton
        isMinimized={isMinimized}
        onOpen={handleOpen}
        onRestore={handleRestore}
      />
    );
  }

  return (
    <div className={styles.chatContainer}>
      <ChatHeader
        status={status}
        messages={messages}
        isThinking={agentStatus !== null}
        draft={inputValue}
        onMinimize={handleMinimize}
        onClose={handleClose}
      />

      {error && (
        <div style={{ padding: '8px 12px 0' }}>
          <InlineAlert
            variant="error"
            compact
            title={error}
            onRetry={reconnect}
            retryLabel="Reconnect"
          />
        </div>
      )}

      <ChatMessageList
        status={status}
        messages={messages}
        agentStatus={agentStatus}
        listRef={listRef}
        endRef={endRef}
      >
        {showQuickActions && <ChatQuickActions onSend={handleChoiceSend} />}
      </ChatMessageList>

      <ChatChoices choices={choices} onSend={handleChoiceSend} />

      <ChatCommandMenu
        visible={showCmdMenu}
        commands={filteredCmds}
        onExecute={executeCmd}
      />

      <div className={styles.inputContainer}>
        <Button
          type="text"
          icon={<MenuOutlined />}
          aria-label="Chat commands"
          title="Chat commands"
          aria-expanded={showCmdMenu}
          onClick={() => setShowCmdMenu((shown) => !shown)}
          disabled={inputLocked}
        />
        <Input.TextArea
          value={inputValue}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          autoSize={{ minRows: 1, maxRows: 4 }}
          maxLength={MAX_MESSAGE_CHARS}
          placeholder={
            inputLocked && choices
              ? 'Please select an option above'
              : 'Type a message…'
          }
          disabled={inputLocked || status !== 'connected'}
          className={styles.input}
        />
        <Button
          type="primary"
          icon={<SendOutlined />}
          aria-label="Send message"
          title={status !== 'connected' ? 'Connecting to the assistant…' : 'Send message'}
          onClick={handleSend}
          disabled={inputLocked || status !== 'connected' || !inputValue.trim()}
          className={styles.sendButton}
        />
      </div>
    </div>
  );
};
