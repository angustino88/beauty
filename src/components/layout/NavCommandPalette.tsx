import {
  Clock,
  CornerDownLeft,
  Link2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Search,
  Sun,
  X,
} from 'lucide-react';
import React, { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { notify } from '@/shared/notifications';
import { prefetchRoute } from '@/shared/routing/routePrefetch';
import { useTheme } from '@/shared/theme/ThemeContext';
import styleCss from './layout.module.css';
import {
  navigationGroups,
  searchNavigationPages,
  splitHighlightSegments,
  type NavigationSection,
} from './navigation';
import type { ResolvedNavigationItem } from './navigationPrefs';
import { navPageIcons } from './navIcons';

const GROUP_LABEL_BY_KEY = new Map(navigationGroups.map((group) => [group.key, group.label]));

function sectionSubtitle(section: NavigationSection): string {
  if (section.pages.length > 1) return section.label;
  return GROUP_LABEL_BY_KEY.get(section.group) ?? section.label;
}

type PaletteFilter = 'all' | 'pages' | 'pinned' | 'actions';

const FILTER_TABS: ReadonlyArray<{ id: PaletteFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pages', label: 'Pages' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'actions', label: 'Actions' },
];

interface NavCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  sections: NavigationSection[];
  activePath: string | null;
  pinnedItems: ResolvedNavigationItem[];
  recentItems: ResolvedNavigationItem[];
  pinnedPaths: readonly string[];
  onTogglePin: (path: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

interface PaletteEntry {
  id: string;
  group: string;
  kind: 'page' | 'action';
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  path?: string;
  isCurrent?: boolean;
  isPinned?: boolean;
  shortcut?: string;
  keywords?: string;
  onSelect: () => void;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = splitHighlightSegments(text, query);
  return (
    <>
      {segments.map((segment, index) =>
        segment.matched ? (
          <mark key={`${index}-${segment.text}`} className={styleCss.searchHighlight}>
            {segment.text}
          </mark>
        ) : (
          <React.Fragment key={`${index}-${segment.text}`}>{segment.text}</React.Fragment>
        ),
      )}
    </>
  );
}

const NavCommandPalette: React.FC<NavCommandPaletteProps> = ({
  open,
  onClose,
  sections,
  activePath,
  pinnedItems,
  recentItems,
  pinnedPaths,
  onTogglePin,
  collapsed,
  onToggleCollapsed,
}) => {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PaletteFilter>('all');
  const [selection, setSelection] = useState<{ key: string; index: number }>({
    key: 'all:',
    index: 0,
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const deferredQuery = useDeferredValue(query);
  const trimmedQuery = deferredQuery.trim();
  const selectionKey = `${filter}:${trimmedQuery}`;
  const pinnedSet = useMemo(() => new Set(pinnedPaths), [pinnedPaths]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const closeAndReset = () => {
      setQuery('');
      setFilter('all');
      onClose();
    };

    const goTo = (path: string) => {
      navigate(path);
      closeAndReset();
    };

    const quickActions: PaletteEntry[] = [
      {
        id: 'action:theme',
        group: 'Quick actions',
        kind: 'action',
        label: isDark ? 'Switch to light mode' : 'Switch to dark mode',
        subtitle: 'Appearance',
        icon: isDark ? <Sun size={15} strokeWidth={1.75} /> : <Moon size={15} strokeWidth={1.75} />,
        keywords: 'theme dark light appearance mode color',
        onSelect: () => {
          toggleTheme();
          closeAndReset();
        },
      },
      {
        id: 'action:sidebar',
        group: 'Quick actions',
        kind: 'action',
        label: collapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar',
        subtitle: 'Layout',
        icon: collapsed
          ? <PanelLeftOpen size={15} strokeWidth={1.75} />
          : <PanelLeftClose size={15} strokeWidth={1.75} />,
        shortcut: '[',
        keywords: 'sidebar collapse expand rail navigation layout hide',
        onSelect: () => {
          onToggleCollapsed();
          closeAndReset();
        },
      },
      {
        id: 'action:copy-url',
        group: 'Quick actions',
        kind: 'action',
        label: 'Copy current page link',
        subtitle: 'Share URL',
        icon: <Link2 size={15} strokeWidth={1.75} />,
        keywords: 'copy url link share clipboard route',
        onSelect: () => {
          void navigator.clipboard?.writeText(window.location.href).then(
            () => notify.success('Page link copied'),
            () => notify.warning('Unable to copy link to clipboard'),
          );
          closeAndReset();
        },
      },
    ];

    const matchesQuery = (text: string) => {
      if (!trimmedQuery) return true;
      const terms = trimmedQuery.toLowerCase().split(/\s+/).filter(Boolean);
      const lower = text.toLowerCase();
      return terms.every((term) => lower.includes(term));
    };

    if (filter === 'actions') {
      return quickActions.filter((action) =>
        matchesQuery(`${action.label} ${action.subtitle} ${action.keywords ?? ''}`),
      );
    }

    if (filter === 'pinned') {
      return pinnedItems
        .filter(({ section, page }) => matchesQuery(`${section.label} ${page.label}`))
        .map(({ section, page }) => ({
          id: `pinned:${page.path}`,
          group: 'Pinned',
          kind: 'page',
          label: page.label,
          subtitle: sectionSubtitle(section),
          icon: navPageIcons[page.icon],
          path: page.path,
          isCurrent: activePath === page.path,
          isPinned: true,
          onSelect: () => goTo(page.path),
        }));
    }

    if (trimmedQuery.length > 0) {
      const pageMatches: PaletteEntry[] = searchNavigationPages(trimmedQuery, sections).map(
        ({ section, page }) => ({
          id: `search:${page.path}`,
          group: 'Pages',
          kind: 'page',
          label: page.label,
          subtitle: sectionSubtitle(section),
          icon: navPageIcons[page.icon],
          path: page.path,
          isCurrent: activePath === page.path,
          isPinned: pinnedSet.has(page.path),
          onSelect: () => goTo(page.path),
        }),
      );

      if (filter === 'pages') return pageMatches;

      const actionMatches = quickActions.filter((action) =>
        matchesQuery(`${action.label} ${action.subtitle} ${action.keywords ?? ''}`),
      );

      return [...pageMatches, ...actionMatches];
    }

    const items: PaletteEntry[] = [];
    const seen = new Set<string>();

    if (filter === 'all') {
      for (const { section, page } of pinnedItems) {
        seen.add(page.path);
        items.push({
          id: `pinned:${page.path}`,
          group: 'Pinned',
          kind: 'page',
          label: page.label,
          subtitle: sectionSubtitle(section),
          icon: navPageIcons[page.icon],
          path: page.path,
          isCurrent: activePath === page.path,
          isPinned: true,
          onSelect: () => goTo(page.path),
        });
      }

      for (const { section, page } of recentItems) {
        if (seen.has(page.path)) continue;
        seen.add(page.path);
        items.push({
          id: `recent:${page.path}`,
          group: 'Recent',
          kind: 'page',
          label: page.label,
          subtitle: sectionSubtitle(section),
          icon: <Clock size={14} strokeWidth={1.75} />,
          path: page.path,
          isCurrent: activePath === page.path,
          isPinned: pinnedSet.has(page.path),
          onSelect: () => goTo(page.path),
        });
      }

      items.push(...quickActions);
    }

    for (const section of sections) {
      for (const page of section.pages) {
        if (seen.has(page.path)) continue;
        items.push({
          id: `all:${page.path}`,
          group: filter === 'pages' ? sectionSubtitle(section) : 'All pages',
          kind: 'page',
          label: page.label,
          subtitle: sectionSubtitle(section),
          icon: navPageIcons[page.icon],
          path: page.path,
          isCurrent: activePath === page.path,
          isPinned: pinnedSet.has(page.path),
          onSelect: () => goTo(page.path),
        });
      }
    }

    return items;
  }, [
    activePath,
    collapsed,
    filter,
    isDark,
    navigate,
    onClose,
    onToggleCollapsed,
    pinnedItems,
    pinnedSet,
    recentItems,
    sections,
    toggleTheme,
    trimmedQuery,
  ]);

  const activeIndex = selection.key === selectionKey
    ? Math.min(selection.index, Math.max(0, entries.length - 1))
    : 0;

  useEffect(() => {
    if (!open) return;
    const node = itemRefs.current[activeIndex];
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  if (!open) return null;

  const groupedEntries: Array<{ group: string; items: Array<{ entry: PaletteEntry; flatIndex: number }> }> = [];
  entries.forEach((entry, flatIndex) => {
    const existing = groupedEntries.find((item) => item.group === entry.group);
    if (existing) {
      existing.items.push({ entry, flatIndex });
    } else {
      groupedEntries.push({ group: entry.group, items: [{ entry, flatIndex }] });
    }
  });

  const handleClose = () => {
    setQuery('');
    setFilter('all');
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (query) {
        setQuery('');
      } else if (filter !== 'all') {
        setFilter('all');
      } else {
        handleClose();
      }
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const idx = FILTER_TABS.findIndex((t) => t.id === filter);
      const next = FILTER_TABS[(idx + (event.shiftKey ? FILTER_TABS.length - 1 : 1)) % FILTER_TABS.length];
      setFilter(next.id);
      return;
    }
    if (entries.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelection({
        key: selectionKey,
        index: (activeIndex + 1) % entries.length,
      });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelection({
        key: selectionKey,
        index: (activeIndex - 1 + entries.length) % entries.length,
      });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      entries[activeIndex]?.onSelect();
    }
  };

  const modal = (
    <div
      className={styleCss.paletteBackdrop}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        className={styleCss.paletteDialog}
        role="dialog"
        aria-modal="true"
        aria-label="Quick navigation and commands"
      >
        <div className={styleCss.paletteInputRow}>
          <Search size={16} strokeWidth={1.85} className={styleCss.paletteSearchIcon} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to a page or run a command..."
            aria-label="Jump to a page or run a command"
            aria-controls={listId}
            aria-activedescendant={entries[activeIndex] ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
            className={styleCss.paletteInput}
          />
          {query && (
            <button
              type="button"
              className={styleCss.paletteClearBtn}
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <kbd className={styleCss.paletteEscKbd} aria-hidden="true">
            Esc
          </kbd>
        </div>

        {/* Compact scope filter pills */}
        <div className={styleCss.paletteFilterRow} role="tablist" aria-label="Filter results">
          {FILTER_TABS.map((tab) => {
            const isSelected = filter === tab.id;
            const count = tab.id === 'pinned' ? pinnedItems.length : null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`${styleCss.paletteFilterPill} ${
                  isSelected ? styleCss.paletteFilterPillActive : ''
                }`}
                onClick={() => {
                  setFilter(tab.id);
                  inputRef.current?.focus();
                }}
              >
                <span>{tab.label}</span>
                {count !== null && count > 0 && (
                  <span className={styleCss.paletteFilterCount}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        <div
          id={listId}
          className={styleCss.paletteBody}
          role="listbox"
          aria-label="Navigation destinations and actions"
        >
          {groupedEntries.length > 0 ? (
            groupedEntries.map(({ group, items }) => (
              <div key={group} className={styleCss.paletteGroup}>
                <div className={styleCss.paletteGroupLabel}>{group}</div>
                {items.map(({ entry, flatIndex }) => {
                  const isHighlighted = flatIndex === activeIndex;
                  return (
                    <div
                      key={entry.id}
                      ref={(el) => {
                        itemRefs.current[flatIndex] = el;
                      }}
                      id={`${listId}-${flatIndex}`}
                      role="option"
                      aria-selected={isHighlighted}
                      className={`${styleCss.paletteOption} ${
                        isHighlighted ? styleCss.paletteOptionActive : ''
                      }`}
                      onMouseEnter={() => {
                        setSelection({ key: selectionKey, index: flatIndex });
                        if (entry.path) prefetchRoute(entry.path);
                      }}
                      onClick={entry.onSelect}
                    >
                      <span className={styleCss.paletteOptionIcon} aria-hidden="true">
                        {entry.icon}
                      </span>
                      <span className={styleCss.paletteOptionMain}>
                        <span className={styleCss.paletteOptionLabel}>
                          {trimmedQuery ? (
                            <HighlightedText text={entry.label} query={trimmedQuery} />
                          ) : (
                            entry.label
                          )}
                        </span>
                        <span className={styleCss.paletteOptionSubtitle}>
                          {trimmedQuery ? (
                            <HighlightedText text={entry.subtitle} query={trimmedQuery} />
                          ) : (
                            entry.subtitle
                          )}
                        </span>
                      </span>

                      <span className={styleCss.paletteOptionActions}>
                        {entry.isCurrent && (
                          <span className={styleCss.paletteCurrentBadge}>Current</span>
                        )}
                        {entry.shortcut && (
                          <kbd className={styleCss.paletteShortcutKbd} aria-hidden="true">
                            {entry.shortcut}
                          </kbd>
                        )}
                        {entry.path && (
                          <button
                            type="button"
                            className={`${styleCss.palettePinBtn} ${
                              entry.isPinned ? styleCss.palettePinBtnActive : ''
                            }`}
                            aria-label={entry.isPinned ? `Unpin ${entry.label}` : `Pin ${entry.label}`}
                            title={entry.isPinned ? 'Unpin from sidebar' : 'Pin to sidebar'}
                            onClick={(event) => {
                              event.stopPropagation();
                              onTogglePin(entry.path!);
                            }}
                          >
                            <Pin size={12} aria-hidden="true" />
                          </button>
                        )}
                        {isHighlighted && (
                          <CornerDownLeft
                            size={13}
                            className={styleCss.paletteEnterIcon}
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))
          ) : (
            <div className={styleCss.paletteEmpty} role="status">
              <span className={styleCss.navigationEmptyIcon} aria-hidden="true">
                <Search size={18} />
              </span>
              <p className={styleCss.navigationEmptyTitle}>
                {filter === 'pinned' && !trimmedQuery
                  ? 'No pinned pages yet'
                  : 'No matching pages or actions'}
              </p>
              <p className={styleCss.navigationEmptyHint}>
                {filter === 'pinned' && !trimmedQuery
                  ? 'Hover any sidebar link or press the pin button here to keep frequent pages at the top.'
                  : 'Try searching for a lab area, equipment category, or command.'}
              </p>
              <button
                type="button"
                className={styleCss.navigationEmptyBtn}
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                  inputRef.current?.focus();
                }}
              >
                Show all
              </button>
            </div>
          )}
        </div>

        <div className={styleCss.paletteFooter}>
          <span className={styleCss.paletteHint}>
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            Navigate
          </span>
          <span className={styleCss.paletteHint}>
            <kbd>Tab</kbd>
            Filter
          </span>
          <span className={styleCss.paletteHint}>
            <kbd>↵</kbd>
            Open
          </span>
          <span className={styleCss.paletteHint}>
            <kbd>Esc</kbd>
            Close
          </span>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default React.memo(NavCommandPalette);

