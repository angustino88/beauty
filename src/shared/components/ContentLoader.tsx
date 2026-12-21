import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/controls';
import styles from './ContentLoader.module.css';

interface ContentLoaderProps {
  /** Placeholder lines under the title bar. */
  rows?: number;
  /** Keep the space the loaded content will take, so the page does not jump. */
  minHeight?: number;
  /** What is loading, for screen readers. */
  label?: string;
}

/**
 * The one loading placeholder for page, section, card and chart content.
 * Route-level waits use FullscreenLoading or the route guards' spinner; a
 * small inline Spin stays only inside selects, buttons and status text.
 */
export function ContentLoader({ rows = 4, minHeight, label = 'Loading' }: ContentLoaderProps) {
  const style: CSSProperties | undefined = minHeight ? { minHeight } : undefined;
  return (
    <div className={styles.root} style={style} role="status" aria-busy="true" aria-label={label}>
      <Skeleton active paragraph={{ rows }} />
    </div>
  );
}
