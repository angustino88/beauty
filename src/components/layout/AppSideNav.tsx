import { Layout, Popover, Tooltip } from 'antd';
import { upTo } from '@/shared/styles/breakpoints';
import {
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Search,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { meActions } from '@/features/auth/meSlice';
import { useAppDispatch } from '@/app/store';
import styleCss from './layout.module.css';
import UserAvatarToggle from './UserAvatarToggle';
import {
  findNavigationPage,
  groupNavigationSections,
  type NavigationSection,
} from './navigation';
import {
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  type ResolvedNavigationItem,
} from './navigationPrefs';
import { navPageIcons, navSectionIcons } from './navIcons';
import { prefetchRoute } from '@/shared/routing/routePrefetch';

interface AppSideNavProps {
  collapsed: boolean;
  setCollapsed: (value: boolean) => void;
  sidebarWidth: number;
  resizing: boolean;
  onStartResize: (event: React.MouseEvent<HTMLDivElement>) => void;
  onResetWidth: () => void;
  sections: NavigationSection[];
  pinnedItems: ResolvedNavigationItem[];
  pinnedPaths: readonly string[];
  onTogglePin: (path: string) => void;
  onOpenPalette: () => void;
  shortcutLabel: string;
  collapseShortcutLabel: string;
}

const AppSideNav = ({
  collapsed,
  setCollapsed,
  sidebarWidth,
  resizing,
  onStartResize,
  onResetWidth,
  sections,
  pinnedItems,
  pinnedPaths,
  onTogglePin,
  onOpenPalette,
  shortcutLabel,
  collapseShortcutLabel,
}: AppSideNavProps) => {
  const { pathname } = useLocation();
  const { username, displayName, avatar, roles } = useAuthState();
  const dispatch = useAppDispatch();

  const [openFlyoutKey, setOpenFlyoutKey] = useState<string | null>(null);
  const [scrollEdges, setScrollEdges] = useState({ top: false, bottom: false });
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(upTo('tablet')).matches,
  );

  const scrollRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => groupNavigationSections(sections), [sections]);
  const pinnedSet = useMemo(() => new Set(pinnedPaths), [pinnedPaths]);
  const sectionKeys = sections.map((section) => section.key).join(',');
  const active = useMemo(() => findNavigationPage(pathname, sections), [pathname, sections]);
  const activePath = active?.page.path ?? null;
  const activeSectionKey = active && active.section.pages.length > 1
    ? active.section.key
    : null;

  const context = `${pathname}:${sectionKeys}:${collapsed}`;
  const defaultOpenKey = !collapsed ? activeSectionKey : null;
  const [expansion, setExpansion] = useState<{ context: string; openKey: string | null }>({
    context,
    openKey: defaultOpenKey,
  });

  // Expanded navigation reveals the section for the current route automatically.
  const openSectionKey = expansion.context === context
    ? expansion.openKey
    : defaultOpenKey;

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const top = el.scrollTop > 3;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 3;
    setScrollEdges((prev) =>
      prev.top === top && prev.bottom === bottom ? prev : { top, bottom },
    );
  }, []);

  useEffect(() => {
    const tabletBreakpoint = window.matchMedia(upTo('laptop'));
    const mobileBreakpoint = window.matchMedia(upTo('tablet'));
    const handleTabletChange = (event: MediaQueryListEvent) => setCollapsed(event.matches);
    const handleMobileChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);

    tabletBreakpoint.addEventListener('change', handleTabletChange);
    mobileBreakpoint.addEventListener('change', handleMobileChange);
    return () => {
      tabletBreakpoint.removeEventListener('change', handleTabletChange);
      mobileBreakpoint.removeEventListener('change', handleMobileChange);
    };
  }, [setCollapsed]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isMobile && !collapsed) {
        setCollapsed(true);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [collapsed, isMobile, setCollapsed]);

  // Keep the active navigation link visible when deep-linking into nested sections.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !activePath) return;
    const frame = requestAnimationFrame(() => {
      const currentLink = container.querySelector<HTMLElement>('[aria-current="page"]');
      if (currentLink && typeof currentLink.scrollIntoView === 'function') {
        currentLink.scrollIntoView({ block: 'nearest' });
      }
      updateScrollEdges();
    });
    return () => cancelAnimationFrame(frame);
  }, [activePath, collapsed, openSectionKey, pinnedItems.length, updateScrollEdges]);

  const handleDestinationClick = useCallback((event?: React.MouseEvent) => {
    if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) {
      return;
    }
    setOpenFlyoutKey(null);
    if (window.matchMedia(upTo('tablet')).matches) {
      setCollapsed(true);
    }
  }, [setCollapsed]);

  const toggleSection = useCallback((key: string) => {
    setExpansion({
      context,
      openKey: openSectionKey === key ? null : key,
    });
  }, [context, openSectionKey]);

  const renderPinButton = (path: string, label: string, isPinned: boolean) => (
    <button
      type="button"
      className={`${styleCss.navPinBtn} ${isPinned ? styleCss.navPinBtnActive : ''}`}
      aria-label={isPinned ? `Unpin ${label}` : `Pin ${label}`}
      title={isPinned ? 'Unpin shortcut' : 'Pin shortcut'}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onTogglePin(path);
      }}
    >
      <Pin size={12} aria-hidden="true" />
    </button>
  );

  /** Where a tabbed section's single sidebar entry leads: the open page while inside it, else its first page. */
  const tabbedTarget = (section: NavigationSection) =>
    (activeSectionKey === section.key && activePath) || section.pages[0].path;

  const renderExpandedSection = (section: NavigationSection) => {
    if (section.tabbed && section.pages.length > 1) {
      const target = tabbedTarget(section);
      const isSelected = activeSectionKey === section.key;
      return (
        <div key={section.key} className={styleCss.navItemRow}>
          <Link
            to={target}
            aria-current={isSelected ? 'page' : undefined}
            className={`${styleCss.navLink} ${isSelected ? styleCss.navLinkActive : ''}`}
            onMouseEnter={() => prefetchRoute(target)}
            onFocus={() => prefetchRoute(target)}
            onClick={handleDestinationClick}
          >
            <span className={styleCss.navIcon} aria-hidden="true">
              {navSectionIcons[section.key]}
            </span>
            <span className={styleCss.navLabel}>{section.label}</span>
          </Link>
        </div>
      );
    }

    if (section.pages.length === 1) {
      const page = section.pages[0];
      const isSelected = activePath === page.path;
      const isPinned = pinnedSet.has(page.path);
      return (
        <div key={section.key} className={styleCss.navItemRow}>
          <Link
            to={page.path}
            aria-current={isSelected ? 'page' : undefined}
            className={`${styleCss.navLink} ${isSelected ? styleCss.navLinkActive : ''}`}
            onMouseEnter={() => prefetchRoute(page.path)}
            onFocus={() => prefetchRoute(page.path)}
            onClick={handleDestinationClick}
          >
            <span className={styleCss.navIcon} aria-hidden="true">
              {navPageIcons[page.icon]}
            </span>
            <span className={styleCss.navLabel}>{page.label}</span>
          </Link>
          {renderPinButton(page.path, page.label, isPinned)}
        </div>
      );
    }

    const isOpen = openSectionKey === section.key;
    const hasActiveChild = activeSectionKey === section.key;
    const panelId = `nav-section-${section.key}`;

    return (
      <div key={section.key} className={styleCss.navSection}>
        <button
          type="button"
          className={`${styleCss.navSectionTrigger} ${
            hasActiveChild ? styleCss.navSectionActive : ''
          } ${isOpen ? styleCss.navSectionOpen : ''}`}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => toggleSection(section.key)}
        >
          <span className={styleCss.navIcon} aria-hidden="true">
            {navSectionIcons[section.key]}
          </span>
          <span className={styleCss.navLabel}>{section.label}</span>
          <span className={styleCss.navSectionMeta}>
            {hasActiveChild && !isOpen && (
              <span className={styleCss.navActiveDot} aria-label="Contains active page" />
            )}
            <span className={styleCss.navCount} aria-hidden="true">
              {section.pages.length}
            </span>
            <ChevronRight
              size={14}
              className={`${styleCss.navChevron} ${isOpen ? styleCss.navChevronOpen : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>

        <div
          id={panelId}
          className={`${styleCss.navSubWrap} ${isOpen ? styleCss.navSubWrapOpen : ''}`}
          aria-hidden={!isOpen}
        >
          <div className={styleCss.navSubInner}>
            <div className={styleCss.navSubList}>
              {section.pages.map((page) => {
                const isSelected = activePath === page.path;
                const isPinned = pinnedSet.has(page.path);
                return (
                  <div key={page.path} className={styleCss.navSubRow}>
                    <Link
                      to={page.path}
                      tabIndex={isOpen ? 0 : -1}
                      aria-current={isSelected ? 'page' : undefined}
                      className={`${styleCss.navSubLink} ${isSelected ? styleCss.navSubLinkActive : ''}`}
                      onMouseEnter={() => prefetchRoute(page.path)}
                      onFocus={() => prefetchRoute(page.path)}
                      onClick={handleDestinationClick}
                    >
                      <span className={styleCss.navSubIcon} aria-hidden="true">
                        {navPageIcons[page.icon]}
                      </span>
                      <span className={styleCss.navLabel}>{page.label}</span>
                    </Link>
                    {isOpen && renderPinButton(page.path, page.label, isPinned)}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderCollapsedSection = (section: NavigationSection) => {
    if (section.tabbed && section.pages.length > 1) {
      const target = tabbedTarget(section);
      const isSelected = activeSectionKey === section.key;
      return (
        <Tooltip key={section.key} title={section.label} placement="right">
          <Link
            to={target}
            aria-label={section.label}
            aria-current={isSelected ? 'page' : undefined}
            className={`${styleCss.railLink} ${isSelected ? styleCss.railLinkActive : ''}`}
            onMouseEnter={() => prefetchRoute(target)}
            onFocus={() => prefetchRoute(target)}
            onClick={handleDestinationClick}
          >
            <span className={styleCss.navIcon} aria-hidden="true">
              {navSectionIcons[section.key]}
            </span>
          </Link>
        </Tooltip>
      );
    }

    if (section.pages.length === 1) {
      const page = section.pages[0];
      const isSelected = activePath === page.path;
      return (
        <Tooltip key={section.key} title={page.label} placement="right">
          <Link
            to={page.path}
            aria-label={page.label}
            aria-current={isSelected ? 'page' : undefined}
            className={`${styleCss.railLink} ${isSelected ? styleCss.railLinkActive : ''}`}
            onMouseEnter={() => prefetchRoute(page.path)}
            onFocus={() => prefetchRoute(page.path)}
            onClick={handleDestinationClick}
          >
            <span className={styleCss.navIcon} aria-hidden="true">
              {navPageIcons[page.icon]}
            </span>
          </Link>
        </Tooltip>
      );
    }

    const hasActiveChild = activeSectionKey === section.key;
    const isFlyoutOpen = openFlyoutKey === section.key;

    const flyoutContent = (
      <div className={styleCss.flyoutPanel} role="menu" aria-label={section.label}>
        <div className={styleCss.flyoutHeader}>
          <span className={styleCss.flyoutTitle}>{section.label}</span>
          <span className={styleCss.flyoutCount}>{section.pages.length}</span>
        </div>
        <div className={styleCss.flyoutList}>
          {section.pages.map((page) => {
            const isSelected = activePath === page.path;
            return (
              <Link
                key={page.path}
                to={page.path}
                role="menuitem"
                aria-current={isSelected ? 'page' : undefined}
                className={`${styleCss.flyoutLink} ${isSelected ? styleCss.flyoutLinkActive : ''}`}
                onMouseEnter={() => prefetchRoute(page.path)}
                onFocus={() => prefetchRoute(page.path)}
                onClick={handleDestinationClick}
              >
                <span className={styleCss.navIcon} aria-hidden="true">
                  {navPageIcons[page.icon]}
                </span>
                <span className={styleCss.navLabel}>{page.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    );

    return (
      <Popover
        key={section.key}
        content={flyoutContent}
        trigger={['hover', 'click']}
        placement="rightTop"
        arrow={false}
        destroyOnHidden
        open={isFlyoutOpen}
        onOpenChange={(nextOpen) => setOpenFlyoutKey(nextOpen ? section.key : null)}
        styles={{ container: { padding: 0, background: 'transparent', boxShadow: 'none' } }}
      >
        <button
          type="button"
          aria-label={`${section.label} (${section.pages.length} pages)`}
          aria-haspopup="menu"
          aria-expanded={isFlyoutOpen}
          className={`${styleCss.railLink} ${hasActiveChild ? styleCss.railLinkActive : ''}`}
        >
          <span className={styleCss.navIcon} aria-hidden="true">
            {navSectionIcons[section.key]}
          </span>
          {hasActiveChild && <span className={styleCss.railActivePip} aria-hidden="true" />}
        </button>
      </Popover>
    );
  };

  return (
    <>
      {isMobile && !collapsed && (
        <div
          className={styleCss.mobileBackdrop}
          aria-hidden="true"
          onClick={() => setCollapsed(true)}
        />
      )}
      <Layout.Sider
        collapsed={collapsed}
        collapsedWidth={68}
        width={sidebarWidth}
        className={styleCss.sidebar}
      >
        <nav className={styleCss.sidebarInner} aria-label="Main navigation">
          {/* Top Command Palette search trigger & rail collapse header */}
          <div
            className={`${styleCss.navHeader} ${collapsed ? styleCss.navHeaderCollapsed : ''} ${
              scrollEdges.top ? styleCss.navHeaderScrolled : ''
            }`}
          >
            {collapsed ? (
              <>
                <Tooltip title={`Expand navigation ([ or ${collapseShortcutLabel})`} placement="right">
                  <button
                    type="button"
                    aria-label="Expand navigation"
                    className={styleCss.railActionBtn}
                    onClick={() => setCollapsed(false)}
                  >
                    <PanelLeftOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </Tooltip>
                <Tooltip title={`Quick jump (${shortcutLabel})`} placement="right">
                  <button
                    type="button"
                    aria-label="Quick jump search"
                    className={`${styleCss.railActionBtn} ${styleCss.railSearchBtn}`}
                    onClick={onOpenPalette}
                  >
                    <Search size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </Tooltip>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={styleCss.searchTriggerBtn}
                  aria-label={`Quick jump to any page (${shortcutLabel})`}
                  onClick={onOpenPalette}
                >
                  <Search size={14} strokeWidth={1.8} className={styleCss.searchIcon} aria-hidden="true" />
                  <span className={styleCss.searchTriggerText}>Quick jump...</span>
                  <kbd className={styleCss.searchKbd} aria-hidden="true">
                    {shortcutLabel}
                  </kbd>
                </button>

                <Tooltip title={`Collapse navigation ([ or ${collapseShortcutLabel})`} placement="right">
                  <button
                    type="button"
                    aria-label="Collapse navigation"
                    className={styleCss.collapseBtn}
                    onClick={() => setCollapsed(true)}
                  >
                    <PanelLeftClose size={16} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </Tooltip>
              </>
            )}
          </div>

          {/* Scrollable navigation area */}
          <div
            ref={scrollRef}
            onScroll={updateScrollEdges}
            className={`${styleCss.navScroll} ${collapsed ? styleCss.navScrollCollapsed : ''}`}
          >
            <div className={styleCss.navGroups}>
              {!collapsed && pinnedItems.length > 0 && (
                <div className={styleCss.navGroup} role="group" aria-label="Pinned shortcuts">
                  <div className={styleCss.navGroupHeaderRow}>
                    <span className={styleCss.navGroupLabel}>Pinned</span>
                    <span className={styleCss.navGroupCount}>{pinnedItems.length}</span>
                  </div>
                  <div className={styleCss.navGroupList}>
                    {pinnedItems.map(({ section, page }) => {
                      const isSelected = activePath === page.path;
                      return (
                        <div key={`pin-${page.path}`} className={styleCss.navItemRow}>
                          <Link
                            to={page.path}
                            aria-current={isSelected ? 'page' : undefined}
                            className={`${styleCss.navLink} ${isSelected ? styleCss.navLinkActive : ''}`}
                            onMouseEnter={() => prefetchRoute(page.path)}
                            onFocus={() => prefetchRoute(page.path)}
                            onClick={handleDestinationClick}
                          >
                            <span className={styleCss.navIcon} aria-hidden="true">
                              {navPageIcons[page.icon]}
                            </span>
                            <span className={styleCss.navLabel}>{page.label}</span>
                            {section.pages.length > 1 && (
                              <span className={styleCss.navPinnedSection}>{section.label}</span>
                            )}
                          </Link>
                          {renderPinButton(page.path, page.label, true)}
                        </div>
                      );
                    })}
                  </div>
                  <div className={styleCss.navPinnedDivider} aria-hidden="true" />
                </div>
              )}

              {groups.map((group, groupIndex) => (
                <div
                  key={group.key}
                  className={styleCss.navGroup}
                  role="group"
                  aria-label={group.label}
                >
                  {collapsed ? (
                    groupIndex > 0 && <div className={styleCss.railGroupDivider} aria-hidden="true" />
                  ) : (
                    <div className={styleCss.navGroupLabel}>{group.label}</div>
                  )}
                  <div className={collapsed ? styleCss.railGroupList : styleCss.navGroupList}>
                    {group.sections.map((section) =>
                      collapsed ? renderCollapsedSection(section) : renderExpandedSection(section),
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={scrollEdges.bottom ? styleCss.footerScrolled : undefined}>
            <UserAvatarToggle
              username={username}
              displayName={displayName}
              avatar={avatar}
              roles={roles}
              collapsed={collapsed}
              onUploadSuccess={(url) => dispatch(meActions.setAvatar(url))}
              onRemoveSuccess={() => dispatch(meActions.setAvatar(null))}
            />
          </div>

          {/* Drag-to-resize edge handle (desktop expanded mode) */}
          {!collapsed && !isMobile && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize navigation sidebar (double-click to reset)"
              aria-valuemin={MIN_SIDEBAR_WIDTH}
              aria-valuemax={MAX_SIDEBAR_WIDTH}
              aria-valuenow={sidebarWidth}
              title="Drag to resize · Double-click to reset"
              className={`${styleCss.resizeHandle} ${resizing ? styleCss.resizeHandleActive : ''}`}
              onMouseDown={onStartResize}
              onDoubleClick={onResetWidth}
            />
          )}
        </nav>
      </Layout.Sider>
    </>
  );
};

export default React.memo(AppSideNav);


