import { Skeleton } from 'antd';
import styles from './PageLoadingFallback.module.css';

/** Non-blocking content-area skeleton displayed while a lazy route chunk loads. */
export function PageLoadingFallback() {
  return (
    <div className={styles.container} role="status" aria-busy="true" aria-label="Loading page">
      <div className={styles.headerRow}>
        <Skeleton.Input active style={{ width: 220, height: 28 }} />
        <Skeleton.Button active style={{ width: 120, height: 32 }} />
      </div>
      <div className={styles.surface}>
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    </div>
  );
}
