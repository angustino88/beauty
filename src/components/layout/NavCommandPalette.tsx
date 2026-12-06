import {
  Clock,
  CornerDownLeft,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Search,
  Sun,
  X,
} from 'lucide-react';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@/shared/theme/ThemeContext';
import styleCss from './layout.module.css';
import {
  navigationGroups,
  searchNavigationPages,
  splitHighlightSegments,
  type NavigationSection,
} from './navigation';
import type { ResolvedNavigationItem } from './navigationPrefs';
import { pageIcons } from './pageIcons';

const GROUP_LABEL_BY_KEY = new Map(navigationGroups.map((group) => [group.key, group.label]));

function sectionSubtitle(section: NavigationSection): string {
  if (section.pages.length > 1) return section.label;
  return GROUP_LABEL_BY_KEY.get(section.group) ?? section.label;
}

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
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  path?: string;
  isCurrent?: boolean;
  isPinned?: boolean;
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
  const [selection, setSelection] = useState<{ query: string; index: number }>({
    query: '',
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

  const trimmedQuery = query.trim();
  const pinnedSet = useMemo(() => new Set(pinnedPaths), [pinnedPaths]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const goTo = (path: string) => {
      navigate(path);
      setQuery('');
      onClose();
    };

    const quickActions: PaletteEntry[] = [
      {
        id: 'action:theme',
        group: 'Quick actions',
        label: isDark ? 'Switch to light mode' : 'Switch to dark mode',
        subtitle: 'Appearance',
        icon: isDark ? <Sun size={15} /> : <Moon size={15} />,
        keywords: 'theme dark light appearance mode color',
        onSelect: () => {
          toggleTheme();
          setQuery('');
          onClose();
        },
      },
      {
        id: 'action:sidebar',
        group: 'Quick actions',
        label: collapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar',
        subtitle: 'Layout',
        icon: collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />,
        keywords: 'sidebar collapse expand rail navigation layout',
        onSelect: () => {
          onToggleCollapsed();
          setQuery('');
          onClose();
        },
      },
    ];

    if (trimmedQuery.length > 0) {
      const terms = trimmedQuery.toLowerCase().split(/\s+/).filter(Boolean);
      const pageMatches: PaletteEntry[] = searchNavigationPages(trimmedQuery, sections).map(
        ({ section, page }) => ({
          id: `search:${page.path}`,
          group: 'Pages',
          label: page.label,
          subtitle: sectionSubtitle(section),
          icon: pageIcons[page.icon],
          path: page.path,
          isCurrent: activePath === page.path,
          isPinned: pinnedSet.has(page.path),
          onSelect: () => goTo(page.path),
        }),
      );

      const actionMatches = quickActions.filter((action) => {
        const haystack = `${action.label} ${action.subtitle} ${action.keywords ?? ''}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      });

      return [...pageMatches, ...actionMatches];
    }

    const items: PaletteEntry[] = [];
    const seen = new Set<string>();

    for (const { section, page } of pinnedItems) {
      seen.add(page.path);
      items.push({
        id: `pinned:${page.path}`,
        group: 'Pinned',
        label: page.label,
        subtitle: sectionSubtitle(section),
        icon: pageIcons[page.icon],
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
        label: page.label,
        subtitle: sectionSubtitle(section),
        icon: <Clock size={14} />,
        path: page.path,
        isCurrent: activePath === page.path,
        isPinned: pinnedSet.has(page.path),
        onSelect: () => goTo(page.path),
      });
    }

    items.push(...quickActions);

    for (const section of sections) {
      for (const page of section.pages) {
        if (seen.has(page.path)) continue;
        items.push({
          id: `all:${page.path}`,
          group: 'All pages',
          label: page.label,
          subtitle: sectionSubtitle(section),
          icon: pageIcons[page.icon],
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

  const activeIndex = selection.query === trimmedQuery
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
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (query) {
        setQuery('');
      } else {
        handleClose();
      }
      return;
    }
    if (entries.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelection({
        query: trimmedQuery,
        index: (activeIndex + 1) % entries.length,
      });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelection({
        query: trimmedQuery,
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
          <Search size={16} className={styleCss.paletteSearchIcon} aria-hidden="true" />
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
                      onMouseEnter={() => setSelection({ query: trimmedQuery, index: flatIndex })}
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
              <p className={styleCss.navigationEmptyTitle}>No matching pages or actions</p>
              <p className={styleCss.navigationEmptyHint}>
                Try searching for a lab area, equipment category, or command.
              </p>
              <button
                type="button"
                className={styleCss.navigationEmptyBtn}
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
              >
                Clear search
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
