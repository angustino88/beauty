import React, { useEffect, useState } from 'react';
import { PixelBuddy, usePrefersReducedMotion } from '@/features/pixel-buddy';
import { usePageSeason } from '@/shared/season';
import { BREATH_REST_MS, mangoStep, type MangoMoment } from '../mangoMoment';
import styles from '../ChatWidget.module.css';

/** Mango in the chat header, acting out what the assistant is doing, dressed for the header's season. Decorative: the status and messages say it in words. */
export const ChatMango: React.FC<{ moment: MangoMoment }> = ({ moment }) => {
  const season = usePageSeason();
  const reducedMotion = usePrefersReducedMotion();
  const [played, setPlayed] = useState({ key: moment.key, step: 0 });
  const step = played.key === moment.key ? played.step : 0;
  const { anim, rest } = mangoStep(moment, step);

  // Reduced motion shows one picture for the moment, then the standing pose; a wait keeps its picture.
  const next = () => setPlayed({ key: moment.key, step: reducedMotion ? moment.acts.length : step + 1 });
  const stays = reducedMotion && moment.then === 'repeat';
  const holds = moment.then === 'hold' && step === moment.acts.length - 1;

  useEffect(() => {
    if (!rest || reducedMotion) return;
    const handle = window.setTimeout(() => setPlayed({ key: moment.key, step: step + 1 }), BREATH_REST_MS);
    return () => window.clearTimeout(handle);
  }, [rest, reducedMotion, moment.key, step]);

  return (
    <span className={styles.mango} aria-hidden="true" data-moment={anim}>
      <PixelBuddy
        key={`${moment.key} ${step}`}
        anim={anim}
        size={64}
        once
        still={rest}
        outfit={season}
        onDone={rest || stays || holds ? undefined : next}
      />
    </span>
  );
};
