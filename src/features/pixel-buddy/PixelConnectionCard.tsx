import { useCallback, useEffect, useState } from 'react';
import { PixelScene } from './PixelScene';
import styles from './PixelConnectionCard.module.css';

/** Short network blips pass without the art; it appears once the outage has lasted this long. */
export const OFFLINE_CARD_DELAY_MS = 2000;
/** How long the back-online banner stays after the plug goes back in. */
const RESTORED_HOLD_MS = 1600;

interface PixelConnectionCardProps {
  /** offline: the mango pulls the plug and waits holding it. restored: it plugs back in and cheers. */
  status: 'offline' | 'restored';
  /** Called once the back-online scene has played, so the caller can remove the banner. */
  onRestoredDone?: () => void;
}

/**
 * The connection scene, sized to sit in the action slot of the offline / back-online banner, so it
 * never covers the page. Decorative: the banner text carries the message for screen readers.
 * The box keeps its size before the art appears, so the banner does not jump.
 */
export function PixelConnectionCard({ status, onRestoredDone }: PixelConnectionCardProps) {
  const [ready, setReady] = useState(status === 'restored');
  const [played, setPlayed] = useState(false);
  const handleDone = useCallback(() => setPlayed(true), []);

  useEffect(() => {
    if (status !== 'offline') return;
    const handle = window.setTimeout(() => setReady(true), OFFLINE_CARD_DELAY_MS);
    return () => window.clearTimeout(handle);
  }, [status]);

  useEffect(() => {
    if (status !== 'restored' || !played) return;
    const handle = window.setTimeout(() => onRestoredDone?.(), RESTORED_HOLD_MS);
    return () => window.clearTimeout(handle);
  }, [status, played, onRestoredDone]);

  const restored = status === 'restored';
  return (
    <div className={styles.art} data-status={status} aria-hidden="true">
      {ready && (
        <PixelScene
          key={status}
          scene={restored ? 'backOnline' : 'offline'}
          once={restored}
          onDone={restored ? handleDone : undefined}
          scale={1}
          className={styles.scene}
        />
      )}
    </div>
  );
}
