import { cloneElement, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { findNavigationPage, navigationSections } from './navigation';
import { navPageIcons } from './navIcons';
import { cn } from '@/shared/lib/utils';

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
  return cloneElement(icon as ReactElement<{ size?: number }>, { size: 20 });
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
      data-tour="page-header"
      className={cn(
        'tw:flex tw:min-h-control-lg tw:items-center tw:justify-between tw:gap-4 tw:pb-1 tw:max-md:flex-wrap',
        wrapControls && 'tw:flex-wrap',
        sticky && 'tw:sticky tw:top-0 tw:z-10 tw:bg-background',
      )}
    >
      <div className="tw:flex tw:min-w-0 tw:items-center tw:gap-3">
        {tile && (
          <span className="tw:inline-flex tw:size-control-lg tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg tw:bg-primary-bg tw:text-primary-fg" aria-hidden="true">
            {tile}
          </span>
        )}
        <div className="tw:min-w-0">
          <h1 className="tw:heading tw:wrap-anywhere" style={style?.title}>
            {title}
          </h1>
          {description && (
            <p className="tw:m-0 tw:mt-0.5 tw:max-w-[72ch] tw:text-sm tw:text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {controls && (
        <div
          data-tour="page-actions"
          className={cn(
            'tw:flex tw:min-w-0 tw:items-center tw:justify-end tw:gap-2 tw:max-md:basis-full tw:max-md:flex-wrap tw:max-md:justify-start',
            wrapControls ? 'tw:flex-[1_1_min(480px,100%)] tw:flex-wrap' : 'tw:flex-1',
          )}
          style={style?.controls}
        >
          {controls}
        </div>
      )}
    </header>
  );
}
