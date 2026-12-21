import styles from './TableSkeleton.module.css';

interface TableSkeletonProps {
  /** Placeholder rows, about one page of the table. */
  rows?: number;
  /** Placeholder columns. */
  columns?: number;
  label?: string;
}

const WIDTHS = ['72%', '56%', '88%', '40%', '64%', '48%', '80%'];

/**
 * Grey rows in the table's own shape, shown while a table loads its first
 * page (design-system rule 11). Pass it as the table's `locale.emptyText`
 * while loading with no rows, and leave the shared spinner off for that load.
 */
export function TableSkeleton({ rows = 8, columns = 6, label = 'Loading' }: TableSkeletonProps) {
  return (
    <div className={styles.root} role="status" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className={styles.row} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }, (_, col) => (
            <span
              key={col}
              className={styles.bar}
              style={{ width: WIDTHS[(row + col) % WIDTHS.length], animationDelay: `${row * 60}ms` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
