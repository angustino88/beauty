import { Spin } from 'antd';
import type { ReactNode } from 'react';
import { PixelScene } from './PixelScene';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelLoader.module.css';

export interface PixelLoaderProps {
  /** What is happening, read out to screen readers too. */
  label: string;
  /** A light line under the label. */
  quip?: ReactNode;
  /** Covers the whole window, like Ant Design's fullscreen Spin. */
  fullscreen?: boolean;
}

/**
 * A waiting screen with the mango hard at work beside a filling progress bar. Falls back to Ant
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
        <PixelScene scene="loading" scale={2} />
        <span className={styles.label}>{label}</span>
        {quip ? <span className={styles.quip}>{quip}</span> : null}
      </div>
    </div>
  );
}
