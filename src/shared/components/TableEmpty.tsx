import type { ReactNode } from 'react';
import { Empty } from '@/components/ui/controls';
import styles from './TableEmpty.module.css';

interface TableEmptyProps {
  /** Short headline, e.g. "No requisitions yet" or "No matching tickets". */
  title?: ReactNode;
  /** One line on why it is empty or what to do next. */
  description?: ReactNode;
  /** The next step: create the first item, or clear the filters. */
  action?: ReactNode;
  /** Picture above the text. Defaults to the kit’s small empty picture. */
  image?: ReactNode;
}

/**
 * The empty state for tables and panels (design-system rule 7): a picture, a
 * headline, one line of guidance and, where there is one, the next step as a
 * button. A table with no rows because of filters offers to clear them; a
 * table with no rows at all offers to create the first one.
 */
export function TableEmpty({ title, description, action, image }: TableEmptyProps) {
  return (
    <Empty
      className={styles.empty}
      image={image ?? Empty.PRESENTED_IMAGE_SIMPLE}
      description={
        <span className={styles.copy}>
          {title && <strong className={styles.title}>{title}</strong>}
          {description && <span className={styles.description}>{description}</span>}
        </span>
      }
    >
      {action && <div className={styles.action}>{action}</div>}
    </Empty>
  );
}
