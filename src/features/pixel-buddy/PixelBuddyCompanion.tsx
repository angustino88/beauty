import { useCallback, useEffect, useRef, useState } from 'react';
import { getToastsSnapshot, subscribeToasts } from '@/shared/notifications/toastStore';
import type { ToastRecord } from '@/shared/notifications/types';
import { PixelBuddy } from './PixelBuddy';
import { CHEER_QUIPS, CLICK_QUIPS, isCheerWorthy, pickQuip } from './quips';
import type { MangoAnim } from './mangoTypes';
import { useCornerBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelBuddyCompanion.module.css';

/** The mango naps after this long without a click, key press or pointer move. */
const SLEEP_AFTER_MS = 2 * 60 * 1000;
/** At most one cheer in this window, so a burst of saves doesn't turn into a dance party. */
const CHEER_COOLDOWN_MS = 15 * 1000;
/** The speech bubble stays a little longer than the wave itself. */
const BUBBLE_MS = 4500;

interface Act {
  /** Unique per act, so the animation and bubble replay even when the same line comes up twice. */
  id: number;
  anim: Extract<MangoAnim, 'wave' | 'cheer' | 'wake'>;
  text: string | null;
  /** Read aloud by screen readers. Cheers stay silent because the success toast already speaks. */
  announce: boolean;
}

/**
 * The Lab Mango corner companion. Sits just left of the chat launcher, never over page content:
 * - click: waves and says a short, friendly line
 * - a success toast (booking made, goods received, ticket updated): a quick cheer
 * - two quiet minutes: dozes off, and wakes with a stretch on the next click, key press or pointer move
 * Between those moments it holds still, so it never pulls the eye away from the page.
 * Opt-in (Header theme panel), and hidden on narrow screens, where the bottom belongs to the mobile nav.
 */
export function PixelBuddyCompanion() {
  const enabled = useCornerBuddyEnabled();
  return enabled ? <Companion /> : null;
}

function Companion() {
  const [act, setAct] = useState<Act | null>(null);
  const [bubble, setBubble] = useState<Act | null>(null);
  const [sleeping, setSleeping] = useState(false);
  const sleepingRef = useRef(false);
  const lastQuipRef = useRef<string | null>(null);
  const lastCheerRef = useRef(0);
  const lastActivityRef = useRef(0);
  const actIdRef = useRef(0);

  const start = useCallback((anim: Act['anim'], text: string | null, announce: boolean) => {
    actIdRef.current += 1;
    const next = { id: actIdRef.current, anim, text, announce };
    setAct(next);
    if (text) setBubble(next);
  }, []);

  useEffect(() => {
    if (!bubble) return;
    const handle = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    return () => window.clearTimeout(handle);
  }, [bubble]);

  // Nap after a quiet spell; any activity wakes the mango with a stretch.
  useEffect(() => {
    lastActivityRef.current = Date.now();
    const markActive = () => {
      lastActivityRef.current = Date.now();
      if (sleepingRef.current) {
        sleepingRef.current = false;
        setSleeping(false);
        start('wake', null, false);
      }
    };
    const check = window.setInterval(() => {
      if (!sleepingRef.current && Date.now() - lastActivityRef.current >= SLEEP_AFTER_MS) {
        sleepingRef.current = true;
        setSleeping(true);
        setAct(null);
      }
    }, 15 * 1000);
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;
    events.forEach((name) => window.addEventListener(name, markActive, { passive: true }));
    return () => {
      window.clearInterval(check);
      events.forEach((name) => window.removeEventListener(name, markActive));
    };
  }, [start]);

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
        sleepingRef.current = false;
        setSleeping(false);
        start('cheer', pickQuip(CHEER_QUIPS, null, Math.random()), false);
      }
    });
  }, [start]);

  const handleClick = useCallback(() => {
    const text = pickQuip(CLICK_QUIPS, lastQuipRef.current, Math.random());
    lastQuipRef.current = text;
    sleepingRef.current = false;
    setSleeping(false);
    start('wave', text, true);
  }, [start]);

  const finishAct = useCallback(() => setAct(null), []);

  const anim: MangoAnim = act?.anim ?? (sleeping ? 'sleep' : 'idle');

  return (
    <div className={styles.dock} data-mood={anim}>
      {bubble?.text ? (
        <div key={bubble.id} className={styles.bubble} aria-hidden="true">
          {bubble.text}
        </div>
      ) : null}
      <span className={styles.srOnly} role="status" aria-live="polite">
        {bubble?.announce ? bubble.text : ''}
      </span>
      <button
        type="button"
        className={styles.button}
        onClick={handleClick}
        aria-label="Lab Mango, the pixel mascot. Click to say hello."
      >
        <PixelBuddy
          key={act?.id ?? anim}
          anim={anim}
          once={Boolean(act)}
          still={!act}
          onDone={finishAct}
          size={64}
        />
      </button>
    </div>
  );
}
