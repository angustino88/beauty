import React from 'react';
import { Button } from '@/components/ui/controls';
import { CONFIRM_CHOICE, isConfirmation } from '../constants';
import styles from '../ChatWidget.module.css';

interface ChatChoicesProps {
  choices: string[] | null;
  onSend: (text: string) => void;
}

/** The answers the assistant offers. The input is locked until one is picked. */
export const ChatChoices: React.FC<ChatChoicesProps> = ({ choices, onSend }) => {
  if (!choices || choices.length === 0) return null;
  const confirming = isConfirmation(choices);

  return (
    <div className={styles.choicesContainer} role="group" aria-label="Pick an answer">
      {choices.map((choice) => (
        confirming && choice === CONFIRM_CHOICE ? (
          <Button key={choice} type="primary" onClick={() => onSend(choice)} className={styles.confirmButton}>
            {choice}
          </Button>
        ) : (
          <Button key={choice} onClick={() => onSend(choice)} className={styles.choiceButton}>
            {choice}
          </Button>
        )
      ))}
    </div>
  );
};
