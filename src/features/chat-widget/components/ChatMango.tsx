import React from 'react';
import { usePageSeason } from '@/shared/season';
import type { MangoMoment } from '../mangoMoment';
import { MangoCharacter } from './MangoCharacter';
import styles from '../ChatWidget.module.css';

/** Mango in the chat header, acting out what the assistant is doing, dressed for the header's season. */
export const ChatMango: React.FC<{ moment: MangoMoment }> = ({ moment }) => (
  <MangoCharacter key={moment.key} pose={moment.pose} season={usePageSeason()} size={60} className={styles.mango} />
);
