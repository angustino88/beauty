import type { NavigationPage, NavigationSection } from './navigation';

export const PINNED_STORAGE_KEY = 'labmango:nav:pinned';
export const RECENT_STORAGE_KEY = 'labmango:nav:recent';
export const COLLAPSED_STORAGE_KEY = 'labmango:nav:collapsed';

export const MAX_PINNED_PAGES = 6;
export const MAX_RECENT_PAGES = 5;

export interface ResolvedNavigationItem {
  section: NavigationSection;
  page: NavigationPage;
}

export function togglePinnedPath(pinned: readonly string[], path: string): string[] {
  if (pinned.includes(path)) {
    return pinned.filter((item) => item !== path);
  }
  return [path, ...pinned].slice(0, MAX_PINNED_PAGES);
}

export function recordRecentPath(recent: readonly string[], path: string): string[] {
  return [path, ...recent.filter((item) => item !== path)].slice(0, MAX_RECENT_PAGES);
}

export function resolveVisiblePaths(
  paths: readonly string[],
  sections: readonly NavigationSection[],
): ResolvedNavigationItem[] {
  const byPath = new Map<string, ResolvedNavigationItem>();
  for (const section of sections) {
    for (const page of section.pages) {
      byPath.set(page.path, { section, page });
    }
  }
  const resolved: ResolvedNavigationItem[] = [];
  for (const path of paths) {
    const match = byPath.get(path);
    if (match) resolved.push(match);
  }
  return resolved;
}

export function readStoredPaths(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.startsWith('/'));
  } catch {
    return [];
  }
}

export function writeStoredPaths(key: string, paths: readonly string[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(paths));
  } catch {
    // Ignore blocked storage (e.g. private browsing).
  }
}

export function readStoredCollapsed(): boolean | null {
  try {
    const raw = window.localStorage.getItem(COLLAPSED_STORAGE_KEY);
    if (raw === '1') return true;
    if (raw === '0') return false;
    return null;
  } catch {
    return null;
  }
}

export function writeStoredCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
  } catch {
    // Ignore blocked storage.
  }
}
