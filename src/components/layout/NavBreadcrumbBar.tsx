import { Popover, Tooltip } from 'antd';
import { ChevronDown, ChevronRight, Pin, Search } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import styleCss from './layout.module.css';
import { navigationGroups, type NavigationPage, type NavigationSection } from './navigation';
import { pageIcons } from './pageIcons';

interface NavBreadcrumbBarProps {
  active: { section: NavigationSection; page: NavigationPage } | undefined;
  isPinned: boolean;
  onTogglePin: (path: string) => void;
  onOpenPalette: () => void;
  shortcutLabel: string;
}

const NavBreadcrumbBar: React.FC<NavBreadcrumbBarProps> = ({
  active,
  isPinned,
  onTogglePin,
  onOpenPalette,
  shortcutLabel,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const groupLabel = useMemo(() => {
    if (!active) return null;
    return navigationGroups.find((group) => group.key === active.section.group)?.label ?? null;
  }, [active]);

  if (!active) return null;

  const { section, page } = active;
  const hasSiblings = section.pages.length > 1;

  const siblingMenu = hasSiblings ? (
    <div className={styleCss.crumbMenu} role="menu" aria-label={`Switch page in ${section.label}`}>
      <div className={styleCss.flyoutHeader}>
        <span className={styleCss.flyoutTitle}>{section.label}</span>
        <span className={styleCss.flyoutCount}>{section.pages.length}</span>
      </div>
      <div className={styleCss.flyoutList}>
        {section.pages.map((sibling) => {
          const isCurrent = sibling.path === page.path;
          return (
            <Link
              key={sibling.path}
              to={sibling.path}
              role="menuitem"
              aria-current={isCurrent ? 'page' : undefined}
              className={`${styleCss.flyoutLink} ${isCurrent ? styleCss.flyoutLinkActive : ''}`}
              onClick={() => setSwitcherOpen(false)}
            >
              <span className={styleCss.navIcon} aria-hidden="true">
                {pageIcons[sibling.icon]}
              </span>
              <span className={styleCss.navLabel}>{sibling.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  ) : null;

  return (
    <div className={styleCss.breadcrumbBar}>
      <nav className={styleCss.breadcrumbTrail} aria-label="Breadcrumb">
        {groupLabel && (
          <>
            <span className={styleCss.crumbSegment}>{groupLabel}</span>
            <ChevronRight size={13} className={styleCss.crumbSeparator} aria-hidden="true" />
          </>
        )}

        {hasSiblings && (
          <>
            <span className={styleCss.crumbSegment}>{section.label}</span>
            <ChevronRight size={13} className={styleCss.crumbSeparator} aria-hidden="true" />
          </>
        )}

        {hasSiblings ? (
          <Popover
            content={siblingMenu}
            trigger="click"
            placement="bottomLeft"
            arrow={false}
            destroyOnHidden
            open={switcherOpen}
            onOpenChange={setSwitcherOpen}
            styles={{ container: { padding: 0, background: 'transparent', boxShadow: 'none' } }}
          >
            <button
              type="button"
              className={`${styleCss.crumbSwitcher} ${switcherOpen ? styleCss.crumbSwitcherOpen : ''}`}
              aria-haspopup="menu"
              aria-expanded={switcherOpen}
              aria-label={`Current page: ${page.label}. Switch page in ${section.label}`}
            >
              <span className={styleCss.crumbCurrentIcon} aria-hidden="true">
                {pageIcons[page.icon]}
              </span>
              <span>{page.label}</span>
              <ChevronDown size={13} className={styleCss.crumbChevron} aria-hidden="true" />
            </button>
          </Popover>
        ) : (
          <span className={styleCss.crumbCurrent} aria-current="page">
            <span className={styleCss.crumbCurrentIcon} aria-hidden="true">
              {pageIcons[page.icon]}
            </span>
            <span>{page.label}</span>
          </span>
        )}
      </nav>

      <div className={styleCss.breadcrumbActions}>
        <Tooltip title={isPinned ? 'Unpin from sidebar' : 'Pin page to sidebar'}>
          <button
            type="button"
            className={`${styleCss.crumbActionBtn} ${isPinned ? styleCss.crumbActionBtnActive : ''}`}
            aria-label={isPinned ? `Unpin ${page.label} from sidebar` : `Pin ${page.label} to sidebar`}
            aria-pressed={isPinned}
            onClick={() => onTogglePin(page.path)}
          >
            <Pin size={13} aria-hidden="true" />
            <span>{isPinned ? 'Pinned' : 'Pin'}</span>
          </button>
        </Tooltip>

        <button
          type="button"
          className={styleCss.crumbJumpBtn}
          aria-label={`Quick jump (${shortcutLabel})`}
          onClick={onOpenPalette}
        >
          <Search size={12} aria-hidden="true" />
          <span>Jump</span>
          <kbd>{shortcutLabel}</kbd>
        </button>
      </div>
    </div>
  );
};

export default React.memo(NavBreadcrumbBar);
