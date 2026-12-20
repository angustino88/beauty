import { Empty } from '@/components/ui/controls/elements';
import type { ReactNode } from 'react';
import { PixelBuddy } from './PixelBuddy';
import buddyStyles from './PixelBuddy.module.css';
import styles from './PixelEmpty.module.css';

interface PixelEmptyProps {
  description?: ReactNode;
}

/**
 * An empty state with the mango looking around for something to show. Just the character and a
 * shadow. For full-page empty states with room (a first-run screen), not tables: see README.md.
 */
export function PixelEmpty({ description }: PixelEmptyProps) {
  return (
    <Empty
      className={styles.empty}
      image={
        <div className={styles.figure}>
          <PixelBuddy anim="look" size={96} />
          <div className={buddyStyles.shadow} />
        </div>
      }
      description={description}
    />
  );
}
