import { useCallback, useEffect, useRef, useState } from 'react';
import { getToastsSnapshot, subscribeToasts } from '@/shared/notifications/toastStore';
import type { ToastRecord } from '@/shared/notifications/types';
import { PixelBuddy } from './PixelBuddy';
import { CHEER_QUIPS, CLICK_QUIPS, isCheerWorthy, pickQuip } from './quips';
import type { BuddyPose } from './sprite';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import styles from './PixelBuddyCompanion.module.css';

/** Pip naps after this long without a click, key press or pointer move. */
const SLEEP_AFTER_MS = 2 * 60 * 1000;
/** At most one cheer in this window, so a burst of saves doesn't turn into a dance party. */
const CHEER_COOLDOWN_MS = 15 * 1000;
const WAVE_MS = 4500;
const CHEER_MS = 2400;

interface Act {
  /** Unique per act, so the bubble replays its pop-in even when the same line comes up twice. */
  id: number;
  mood: 'wave' | 'cheer';
  text: string;
  /** Read aloud by screen readers. Cheers stay silent because the success toast already speaks. */
  announce: boolean;
}

/**
 * Pip, the corner companion. Sits just left of the chat launcher, never over page content:
 * - click: waves and says a short, friendly line
 * - a success toast (booking made, goods received, ticket updated): a quick cheer
 * - two quiet minutes: dozes off until the next click, key press or pointer move
 * Hidden on narrow screens, where the bottom of the screen belongs to the mobile nav.
 */
export function PixelBuddyCompanion() {
  const enabled = usePixelBuddyEnabled();
  return enabled ? <Companion /> : null;
}

function Companion() {
  const reducedMotion = usePrefersReducedMotion();
  const [act, setAct] = useState<Act | null>(null);
  const [sleeping, setSleeping] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [waveFrame, setWaveFrame] = useState(0);
  const lastQuipRef = useRef<string | null>(null);
  const lastCheerRef = useRef(0);
  const lastActivityRef = useRef(0);
  const actIdRef = useRef(0);

  // Each act ends on its own; a new act restarts the clock.
  useEffect(() => {
    if (!act) return;
    const handle = window.setTimeout(() => setAct(null), act.mood === 'cheer' ? CHEER_MS : WAVE_MS);
    return () => window.clearTimeout(handle);
  }, [act]);

  const waving = act?.mood === 'wave' && !reducedMotion;
  useEffect(() => {
    if (!waving) return;
    const handle = window.setInterval(() => setWaveFrame((frame) => frame + 1), 400);
    return () => window.clearInterval(handle);
  }, [waving]);

  const canBlink = !act && !sleeping && !reducedMotion;
  useEffect(() => {
    if (!canBlink) return;
    let open: number | undefined;
    const handle = window.setInterval(() => {
      setBlinking(true);
      open = window.setTimeout(() => setBlinking(false), 150);
    }, 4200);
    return () => {
      window.clearInterval(handle);
      window.clearTimeout(open);
    };
  }, [canBlink]);

  // Nap after a quiet spell; any activity wakes Pip up.
  useEffect(() => {
    lastActivityRef.current = Date.now();
    const markActive = () => {
      lastActivityRef.current = Date.now();
      setSleeping(false);
    };
    const check = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= SLEEP_AFTER_MS) setSleeping(true);
    }, 15 * 1000);
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;
    events.forEach((name) => window.addEventListener(name, markActive, { passive: true }));
    return () => {
      window.clearInterval(check);
      events.forEach((name) => window.removeEventListener(name, markActive));
    };
  }, []);

  // Cheer on new success toasts, skipping ones about deleting or cancelling.
  useEffect(() => {
    const keyOf = (toast: ToastRecord) => `${toast.id}:${toast.variant}`;
    let seen = new Set(getToastsSnapshot().map(keyOf));
    return subscribeToasts(() => {
      const toasts = getToastsSnapshot();
      const previous = seen;
      // Only remember toasts still on screen, so the set doesn't grow over a long session.
      seen = new Set(toasts.map(keyOf));
      for (const toast of toasts) {
        if (previous.has(keyOf(toast))) continue;
        if (toast.variant !== 'success' || !isCheerWorthy(toast.title)) continue;
        const now = Date.now();
        if (now - lastCheerRef.current < CHEER_COOLDOWN_MS) continue;
        lastCheerRef.current = now;
        setSleeping(false);
        actIdRef.current += 1;
        setAct({ id: actIdRef.current, mood: 'cheer', text: pickQuip(CHEER_QUIPS, null, Math.random()), announce: false });
      }
    });
  }, []);

  const handleClick = useCallback(() => {
    const text = pickQuip(CLICK_QUIPS, lastQuipRef.current, Math.random());
    lastQuipRef.current = text;
    setSleeping(false);
    setWaveFrame(0);
    actIdRef.current += 1;
    setAct({ id: actIdRef.current, mood: 'wave', text, announce: true });
  }, []);

  let pose: BuddyPose = 'idle';
  if (act?.mood === 'wave') pose = waveFrame % 2 === 0 ? 'waveA' : 'waveB';
  else if (act?.mood === 'cheer') pose = 'cheer';
  else if (sleeping) pose = 'sleep';
  else if (blinking && canBlink) pose = 'blink';

  const mood = act?.mood ?? (sleeping ? 'sleep' : 'idle');

  return (
    <div className={styles.dock} data-mood={mood}>
      {act ? (
        <div key={act.id} className={styles.bubble} aria-hidden="true">
          {act.text}
        </div>
      ) : null}
      <span className={styles.srOnly} role="status" aria-live="polite">
        {act?.announce ? act.text : ''}
      </span>
      <button
        type="button"
        className={styles.button}
        onClick={handleClick}
        aria-label="Pip, the Lab Mango mascot. Click to say hello."
      >
        <PixelBuddy pose={pose} size={48} className={styles.sprite} />
      </button>
    </div>
  );
}
