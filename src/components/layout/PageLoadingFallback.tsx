import { Skeleton } from '@/components/ui/controls/elements';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import styles from './PageLoadingFallback.module.css';

/**
 * Content-area placeholder while a page loads: the page header (icon tile,
 * title, description, buttons) and a table surface, in the places the real
 * page will draw them, so nothing jumps when it arrives.
 */
export function PageLoadingFallback() {
  return (
    <div className={styles.container} role="status" aria-busy="true" aria-label="Loading page">
      <div className={styles.headerRow}>
        <div className={styles.titleBlock}>
          <Skeleton.Avatar active shape="square" size={40} className={styles.tile} />
          <div className={styles.titleLines}>
            <Skeleton.Input active style={{ width: 220, height: 24 }} />
            <Skeleton.Input active size="small" style={{ width: 360, maxWidth: '60vw', height: 14 }} />
          </div>
        </div>
        <Skeleton.Button active style={{ width: 120, height: 32 }} />
      </div>
      <div className={styles.surface}>
        <TableSkeleton rows={6} label="Loading page" />
      </div>
    </div>
  );
}
