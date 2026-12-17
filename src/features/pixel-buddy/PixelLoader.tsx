import { Spin } from 'antd';
import type { ReactNode } from 'react';
import { PixelBuddy } from './PixelBuddy';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import buddyStyles from './PixelBuddy.module.css';
import styles from './PixelLoader.module.css';

const BAR_CELLS = 8;

export interface PixelLoaderProps {
  /** What is happening, read out to screen readers too. */
  label: string;
  /** A light line under the label. */
  quip?: ReactNode;
  /** Covers the whole window, like Ant Design's fullscreen Spin. */
  fullscreen?: boolean;
}

/**
 * A waiting screen with the mango hard at work over a filling pixel bar. Falls back to Ant
 * Design's Spin when the user has switched the pixel buddy off. Holds still with reduced motion.
 */
export function PixelLoader({ label, quip, fullscreen = false }: PixelLoaderProps) {
  const showBuddy = usePixelBuddyEnabled();
  if (!showBuddy) {
    return <Spin size="large" description={label} fullscreen={fullscreen} />;
  }
  return (
    <div className={fullscreen ? styles.fullscreen : styles.inline} role="status" aria-live="polite">
      <div className={styles.loader}>
        <PixelBuddy anim="working" size={96} />
        <div className={buddyStyles.shadow} />
        <div className={styles.bar} aria-hidden="true">
          {Array.from({ length: BAR_CELLS }, (_, index) => (
            <span key={index} className={styles.cell} style={{ animationDelay: `${index * 140}ms` }} />
          ))}
        </div>
        <span className={styles.label}>{label}</span>
        {quip ? <span className={styles.quip}>{quip}</span> : null}
      </div>
    </div>
  );
}
