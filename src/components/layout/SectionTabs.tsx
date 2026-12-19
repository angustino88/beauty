import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import styleCss from './layout.module.css';
import { isTabbedSection, type NavigationPage, type NavigationSection } from './navigation';
import { navPageIcons } from './navIcons';
import { prefetchRoute } from '@/shared/routing/routePrefetch';

interface SectionTabsProps {
  active: { section: NavigationSection; page: NavigationPage } | undefined;
}

/**
 * Tabs for the pages of a `tabbed` navigation section (such as the equipment categories). The sidebar shows the
 * section as one entry, and these tabs switch between its pages, so the sidebar stays short. On wide screens they
 * form a vertical rail beside the page that stays in view while it scrolls; on narrow screens, a row above it.
 */
const SectionTabs: React.FC<SectionTabsProps> = ({ active }) => {
  const listRef = useRef<HTMLElement>(null);
  const activePath = active?.page.path;

  // Keep the open tab in view when the list scrolls sideways on narrow screens.
  useEffect(() => {
    const current = listRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (current && typeof current.scrollIntoView === 'function') {
      current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activePath]);

  if (!active || !isTabbedSection(active)) return null;
  const { section, page } = active;

  return (
    <nav ref={listRef} className={styleCss.sectionTabs} aria-label={`${section.label} pages`}>
      <p className={styleCss.sectionTabsHeading}>{section.label}</p>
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
