import { cloneElement, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { findNavigationPage, navigationSections } from './navigation';
import { navPageIcons } from './navIcons';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: ReactNode;
  /**
   * Leading icon in the tinted tile. Defaults to the current page's sidebar
   * icon, so every page header carries the same symbol as its menu entry.
   * Pass `false` to show no tile.
   */
  icon?: ReactNode | false;
  /** One line under the title: what the page is for. */
  description?: ReactNode;
  /** Buttons and filters on the right. */
  controls?: ReactNode;
  /** Kept for older callers; the app shell already shows the page path. */
  breadcrumb?: ReactNode;
  style?: { title?: CSSProperties; controls?: CSSProperties };
  sticky?: boolean;
  wrapControls?: boolean;
}

/** The sidebar icon of the page at `pathname`, sized for the header tile. */
function routeIcon(pathname: string): ReactNode {
  const match = findNavigationPage(pathname, navigationSections);
  const icon = match ? navPageIcons[match.page.icon] : undefined;
  if (!isValidElement(icon)) return null;
  return cloneElement(icon as ReactElement<{ size?: number; strokeWidth?: number }>, { size: 20, strokeWidth: 1.75 });
}

/**
 * The one page header (design-system rule 1): icon tile, title, one line of
 * description and the page's controls on the right. Every top-level page
 * renders this so titles, icons and buttons sit in the same place everywhere.
 */
export function PageHeader({
  title,
  icon,
  description,
  controls,
  style,
  sticky,
  wrapControls,
}: PageHeaderProps) {
  const { pathname } = useLocation();
  const tile = icon === false ? null : (icon ?? routeIcon(pathname));

  return (
    <header
      className={[
        styles.header,
        wrapControls ? styles.wrapControls : '',
        sticky ? styles.sticky : '',
      ].filter(Boolean).join(' ')}
    >
      <div className={styles.copy}>
        <div className={styles.titleRow}>
          {tile && (
            <span className={styles.iconTile} aria-hidden="true">
              {tile}
            </span>
          )}
          <div className={styles.titleText}>
            <h1 className={styles.title} style={style?.title}>
              {title}
            </h1>
            {description && <p className={styles.description}>{description}</p>}
          </div>
        </div>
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
