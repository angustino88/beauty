import { Empty } from 'antd';
import type { ReactNode } from 'react';
import { PixelBuddy } from './PixelBuddy';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import buddyStyles from './PixelBuddy.module.css';
import styles from './PixelEmpty.module.css';

interface PixelEmptyProps {
  description?: ReactNode;
}

/**
 * An empty state with the mango looking around for something to show. Just the character and a
 * shadow, so it stays light inside tables. Falls back to Ant Design's simple empty picture when the
 * user has switched the pixel buddy off.
 */
export function PixelEmpty({ description }: PixelEmptyProps) {
  const showBuddy = usePixelBuddyEnabled();
  return (
    <Empty
      className={showBuddy ? styles.empty : undefined}
      image={
        showBuddy ? (
          <div className={styles.figure}>
            <PixelBuddy anim="look" size={96} />
            <div className={buddyStyles.shadow} />
          </div>
        ) : (
          Empty.PRESENTED_IMAGE_SIMPLE
        )
      }
      description={description}
    />
  );
}
