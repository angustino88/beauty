import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import styleCss from './layout.module.css';
import type { NavigationPage, NavigationSection } from './navigation';
import { navPageIcons } from './navIcons';
import { prefetchRoute } from '@/shared/routing/routePrefetch';

interface SectionTabsProps {
  active: { section: NavigationSection; page: NavigationPage } | undefined;
}

/**
 * Tabs for the pages of a `tabbed` navigation section (such as the equipment categories). The sidebar shows the
 * section as one entry, and these tabs switch between its pages, so the sidebar stays short.
 */
const SectionTabs: React.FC<SectionTabsProps> = ({ active }) => {
  const listRef = useRef<HTMLElement>(null);
  const activePath = active?.page.path;

  // The tabs stay pinned to the top of the scrolling content, so the user can switch category from the
  // bottom of a long table. Sticky toolbars below read this height to sit under the tabs, not behind them.
  const visible = Boolean(active?.section.tabbed && active.section.pages.length > 1);
  useLayoutEffect(() => {
    const nav = listRef.current;
    const scroller = nav?.parentElement;
    if (!visible || !nav || !scroller) return undefined;
    const update = () => scroller.style.setProperty('--lm-section-tabs-height', `${nav.offsetHeight}px`);
    update();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : undefined;
    observer?.observe(nav);
    return () => {
      observer?.disconnect();
      scroller.style.removeProperty('--lm-section-tabs-height');
    };
  }, [visible]);

  // Keep the open tab in view when the list scrolls sideways on narrow screens.
  useEffect(() => {
    const current = listRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (current && typeof current.scrollIntoView === 'function') {
      current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activePath]);

  if (!active || !visible) return null;
  const { section, page } = active;

  return (
    <nav ref={listRef} className={styleCss.sectionTabs} aria-label={`${section.label} pages`}>
      {section.pages.map((tab) => {
        const isCurrent = tab.path === page.path;
        return (
          <Link
            key={tab.path}
            to={tab.path}
            aria-current={isCurrent ? 'page' : undefined}
            className={`${styleCss.sectionTab} ${isCurrent ? styleCss.sectionTabActive : ''}`}
            onMouseEnter={() => prefetchRoute(tab.path)}
            onFocus={() => prefetchRoute(tab.path)}
          >
            <span className={styleCss.sectionTabIcon} aria-hidden="true">
              {navPageIcons[tab.icon]}
            </span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
};

export default React.memo(SectionTabs);
