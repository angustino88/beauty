import { Empty } from 'antd';
import type { ReactNode } from 'react';
import { PixelScene } from './PixelScene';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelEmpty.module.css';

interface PixelEmptyProps {
  description?: ReactNode;
}

/**
 * An empty state with the mango peering into an empty box. Falls back to Ant Design's simple empty
 * picture when the user has switched the pixel buddy off.
 */
export function PixelEmpty({ description }: PixelEmptyProps) {
  const showBuddy = usePixelBuddyEnabled();
  return (
    <Empty
      className={showBuddy ? styles.empty : undefined}
      image={showBuddy ? <PixelScene scene="empty" scale={2} className={styles.scene} /> : Empty.PRESENTED_IMAGE_SIMPLE}
      description={description}
    />
  );
}
