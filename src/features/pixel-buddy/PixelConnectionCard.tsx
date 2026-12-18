import { useCallback, useEffect, useState } from 'react';
import { PixelScene } from './PixelScene';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelConnectionCard.module.css';

/** Short network blips pass without the card; it appears once the outage has lasted this long. */
export const OFFLINE_CARD_DELAY_MS = 2000;
/** How long the back-online card stays after the plug goes back in. */
const RESTORED_HOLD_MS = 1600;

interface PixelConnectionCardProps {
  /** offline: the mango pulls the plug and waits holding it. restored: it plugs back in and cheers. */
  status: 'offline' | 'restored';
  /** Called once the back-online scene has played, so the caller can remove the card. */
  onRestoredDone?: () => void;
}

/**
 * A small card in the bottom-left corner that acts out the connection state. Decorative: the
 * offline banner and the "Connection restored" toast carry the message for screen readers.
 */
export function PixelConnectionCard({ status, onRestoredDone }: PixelConnectionCardProps) {
  const showBuddy = usePixelBuddyEnabled();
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

  if (!showBuddy || !ready) return null;
  const restored = status === 'restored';
  return (
    <div className={styles.card} data-status={status} aria-hidden="true">
      <PixelScene
        key={status}
        scene={restored ? 'backOnline' : 'offline'}
        once={restored}
        onDone={restored ? handleDone : undefined}
        scale={2}
      />
      <span className={styles.caption}>{restored ? 'Back online.' : 'Offline. Waiting for the network…'}</span>
    </div>
  );
}
