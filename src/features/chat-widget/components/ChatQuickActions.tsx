import React from 'react';
import { useCan } from '@/features/auth/hooks/useCan';
import { QUICK_ACTIONS } from '../constants';
import styles from '../ChatWidget.module.css';

/** What the assistant can do for this person, under its greeting. */
export const ChatQuickActions: React.FC<{ onSend: (prompt: string) => void }> = ({ onSend }) => {
  const can = useCan();
  return (
    <div className={styles.quickActions} role="group" aria-label="Things to ask">
      {QUICK_ACTIONS.filter(({ requires }) => !requires || can(requires)).map(({ label, prompt, icon }) => (
        <button key={label} type="button" className={styles.quickAction} onClick={() => onSend(prompt)}>
          <span className={styles.quickActionIcon}>{icon}</span>
          {label}
        </button>
      ))}
    </div>
  );
};
