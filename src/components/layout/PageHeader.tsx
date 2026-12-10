import type { CSSProperties, ReactNode } from 'react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: string;
  /** Optional contextual eyebrow/breadcrumb line above the heading. */
  breadcrumb?: ReactNode;
  /** Optional leading icon rendered inside a tinted accent tile. */
  icon?: ReactNode;
  /** One line under the title: what the page is for. */
  description?: ReactNode;
  controls?: ReactNode;
  style?: { title?: CSSProperties; controls?: CSSProperties };
  sticky?: boolean;
  wrapControls?: boolean;
}

export function PageHeader({
  title,
  breadcrumb,
  icon,
  description,
  controls,
  style,
  sticky,
  wrapControls,
}: PageHeaderProps) {
  return (
    <header
      className={[
        styles.header,
        wrapControls ? styles.wrapControls : '',
        sticky ? styles.sticky : '',
      ].filter(Boolean).join(' ')}
    >
      <div className={styles.copy}>
        {breadcrumb && <div className={styles.breadcrumb}>{breadcrumb}</div>}
        <div className={styles.titleRow}>
          {icon && (
            <span className={styles.iconTile} aria-hidden="true">
              {icon}
            </span>
          )}
          <h1 className={styles.title} style={style?.title}>
            {title}
          </h1>
        </div>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {controls && (
        <div
          className={`${styles.controls} ${wrapControls ? styles.controlsWrap : ''}`}
          style={style?.controls}
        >
          {controls}
        </div>
      )}
    </header>
  );
}
