import React, { useState } from 'react';
import { PixelBuddy } from '@/features/pixel-buddy';
import { usePageSeason } from '@/shared/season';
import type { MangoMoment } from '../mangoMoment';
import styles from '../ChatWidget.module.css';

/** Mango in the chat header, acting out what the assistant is doing, dressed for the header's season. Decorative: the status and messages say it in words. */
export const ChatMango: React.FC<{ moment: MangoMoment }> = ({ moment }) => {
  const season = usePageSeason();
  const [playedKey, setPlayedKey] = useState<string | null>(null);
  const settled = Boolean(moment.settles) && playedKey === moment.key;

  return (
    <span className={styles.mango} aria-hidden="true" data-moment={moment.anim}>
      <PixelBuddy
        key={settled ? 'settled' : moment.key}
        anim={settled ? 'idle' : moment.anim}
        size={64}
        once={!moment.repeat}
        still={settled}
        outfit={season}
        onDone={settled ? undefined : () => setPlayedKey(moment.key)}
      />
    </span>
  );
};
