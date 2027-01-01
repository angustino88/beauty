import { PROCUREMENT_PERMISSIONS, type LabsPermission, type PermissionRequirement } from '../../features/auth/permissions.ts';

export type NavigationGroupKey =
  | 'overview'
  | 'booking'
  | 'inventory'
  | 'upkeep'
  | 'monitoring'
  | 'finance'
  | 'support';

export interface NavigationPage {
  path: string;
  label: string;
  icon: string;
}

export interface NavigationSection {
  key: string;
  label: string;
  group: NavigationGroupKey;
  /** The permission the section's pages need (or a list, any one of which is enough); omitted for pages every
   * signed-in user sees. */
  requires?: PermissionRequirement;
  pages: NavigationPage[];
}

export interface NavigationGroup {
  key: NavigationGroupKey;
  label: string;
  sections: NavigationSection[];
}

export const navigationGroups: ReadonlyArray<{ key: NavigationGroupKey; label: string }> = [
  { key: 'overview', label: 'Workspace' },
  { key: 'booking', label: 'Bookings' },
  { key: 'inventory', label: 'Lab inventory' },
  { key: 'upkeep', label: 'Audits & maintenance' },
  { key: 'monitoring', label: 'Monitoring & analytics' },
  { key: 'finance', label: 'Procurement & finance' },
  { key: 'support', label: 'Support' },
];

export const navigationSections: NavigationSection[] = [
  { key: 'dashboard', label: 'Dashboard', group: 'overview', pages: [
    { path: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  ] },
  { key: '3d-dashboard', label: '3D dashboard', group: 'overview', pages: [
    { path: '/dashboard/3d', label: '3D dashboard', icon: '3d-dashboard' },
  ] },
  { key: 'leaderboard', label: 'Leaderboard', group: 'overview', pages: [
    { path: '/leaderboard', label: 'Leaderboard', icon: 'leaderboard' },
  ] },
  { key: 'site-map', label: 'Site map', group: 'overview', pages: [
    { path: '/dashboard/map', label: 'Site map', icon: 'site-map' },
  ] },
  { key: 'booking-calendar', label: 'Booking calendar', group: 'booking', pages: [
    { path: '/booking-calendar', label: 'Booking calendar', icon: 'booking-calendar' },
  ] },
  { key: 'my-bookings', label: 'My bookings', group: 'booking', pages: [
    { path: '/my-bookings', label: 'My bookings', icon: 'my-bookings' },
  ] },
  { key: 'keys', label: 'Keys', group: 'booking', requires: 'key_booking.manage_own', pages: [
    { path: '/keys', label: 'Keys', icon: 'keys' },
  ] },
  { key: 'spaces', label: 'Spaces', group: 'inventory', requires: 'lab_operations.manage', pages: [
    { path: '/spaces/mapping', label: 'Mapping', icon: 'mapping' },
    { path: '/spaces/room', label: 'Rooms', icon: 'rooms' },
    { path: '/spaces/station', label: 'Stations', icon: 'stations' },
    { path: '/spaces/bench', label: 'Benches', icon: 'benches' },
    { path: '/spaces/bench-setups', label: 'Setup templates', icon: 'bench-setups' },
    { path: '/spaces/3d-models', label: '3D models', icon: '3d-models' },
  ] },
  { key: 'equipment', label: 'Equipment', group: 'inventory', requires: 'lab_operations.manage', pages: [
    { path: '/lab-equipment/computing', label: 'Computing', icon: 'computing' },
    { path: '/lab-equipment/display', label: 'Displays', icon: 'display' },
    { path: '/lab-equipment/debugging', label: 'Debugging', icon: 'debugging' },
    { path: '/lab-equipment/networking', label: 'Networking', icon: 'networking' },
    { path: '/lab-equipment/power', label: 'Power', icon: 'power' },
    { path: '/lab-equipment/accessory', label: 'Accessories', icon: 'accessories' },
    { path: '/lab-equipment/sample', label: 'Samples', icon: 'samples' },
    { path: '/lab-equipment/furniture', label: 'Furniture', icon: 'furniture' },
    { path: '/lab-equipment/instrument', label: 'Instruments', icon: 'instruments' },
    { path: '/lab-equipment/laboratory', label: 'Laboratory', icon: 'laboratory' },
    { path: '/lab-equipment/mechanical', label: 'Mechanical', icon: 'mechanical' },
    { path: '/lab-equipment/other', label: 'Other', icon: 'other' },
    { path: '/lab-equipment/license', label: 'Licenses', icon: 'licenses' },
  ] },
  { key: 'software', label: 'Software', group: 'inventory', requires: 'agent.manage', pages: [
    { path: '/software', label: 'Overview', icon: 'software-overview' },
    { path: '/software/catalog', label: 'Catalog', icon: 'software-catalog' },
    { path: '/software/computers', label: 'Computers', icon: 'software-computers' },
    { path: '/software/deployments', label: 'Deployments', icon: 'software-deployments' },
    { path: '/software/updates', label: 'Automatic updates', icon: 'software-updates' },
  ] },
  { key: 'audit', label: 'Inventory audit', group: 'upkeep', requires: 'lab_operations.manage', pages: [
    { path: '/audit', label: 'Inventory audit', icon: 'audit' },
  ] },
  { key: 'five-s', label: '5S audit', group: 'upkeep', requires: 'five_s_audit.conduct', pages: [
    { path: '/five-s', label: '5S audit', icon: 'five-s' },
  ] },
  { key: 'maintenance', label: 'Maintenance', group: 'upkeep', requires: 'lab_operations.manage', pages: [
    { path: '/maintenance', label: 'Maintenance', icon: 'maintenance' },
  ] },
  { key: 'telemetry', label: 'Telemetry', group: 'monitoring', requires: 'lab_operations.manage', pages: [
    { path: '/telemetry/devices', label: 'Sensors & gateways', icon: 'telemetry-devices' },
    { path: '/telemetry/profiles', label: 'Device profiles', icon: 'device-profiles' },
    { path: '/telemetry/thresholds', label: 'Thresholds', icon: 'telemetry-thresholds' },
  ] },
  { key: 'insights', label: 'Insights', group: 'monitoring', requires: 'lab_operations.manage', pages: [
    { path: '/lab-monitoring', label: 'Lab monitoring', icon: 'monitoring' },
    { path: '/lab-analytics', label: 'Lab analytics', icon: 'analytics' },
  ] },
  { key: 'procurement', label: 'Procurement', group: 'finance', requires: PROCUREMENT_PERMISSIONS, pages: [
    { path: '/requisitions', label: 'Requisitions', icon: 'requisitions' },
    { path: '/receiving', label: 'Receiving', icon: 'receiving' },
  ] },
  { key: 'finance', label: 'Finance', group: 'finance', requires: 'finance.manage', pages: [
    { path: '/expenses', label: 'Expenses', icon: 'expenses' },
    { path: '/finance-report', label: 'Finance report', icon: 'finance-report' },
  ] },
  { key: 'get-started', label: 'Get started', group: 'support', pages: [
    { path: '/get-started', label: 'Get started', icon: 'get-started' },
  ] },
  { key: 'help', label: 'Help', group: 'support', pages: [
    { path: '/service-desk', label: 'Service desk', icon: 'service-desk' },
  ] },
  // Lab administrators; the chatbot's document and usage endpoints check the same permission.
  { key: 'assistant', label: 'Chat assistant', group: 'support', requires: 'workbook.import', pages: [
    { path: '/assistant-documents', label: 'Assistant documents', icon: 'assistant-documents' },
    { path: '/assistant-usage', label: 'Assistant usage', icon: 'assistant-usage' },
  ] },
];

export function getNavigationSections(can: (permission: LabsPermission) => boolean) {
  return navigationSections.filter((section) => {
    const { requires } = section;
    if (!requires) return true;
    return typeof requires === 'string' ? can(requires) : requires.some(can);
  });
}

// Keep search and breadcrumb context while skipping short folders in the sidebar.
export function sidebarSections(sections: NavigationSection[]): NavigationSection[] {
  const direct = (section: NavigationSection, page: NavigationPage): NavigationSection => ({
    ...section, key: page.path, label: page.label, pages: [page],
  });
  return sections.flatMap(section => {
    if (section.pages.length === 2) return section.pages.map(page => direct(section, page));
    if (section.key === 'equipment') {
      const license = section.pages.find(page => page.path === '/lab-equipment/license');
      if (license) return [
        { ...section, pages: section.pages.filter(page => page !== license) },
        direct(section, license),
      ];
    }
    return [section];
  });
}

export function groupNavigationSections(sections: NavigationSection[]): NavigationGroup[] {
  return navigationGroups
    .map((group) => ({
      ...group,
      sections: sections.filter((section) => section.group === group.key),
    }))
    .filter((group) => group.sections.length > 0);
}

export function findNavigationPage(pathname: string, sections: NavigationSection[]) {
  return sections.flatMap((section) => section.pages.map((page) => ({ section, page })))
    .filter(({ page }) => pathname === page.path || pathname.startsWith(`${page.path}/`))
    .sort((a, b) => b.page.path.length - a.page.path.length)[0];
}

export function searchNavigationPages(query: string, sections: NavigationSection[]) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return sections.flatMap((section) => section.pages.map((page) => ({ section, page })))
    .filter(({ section, page }) => {
      const text = `${section.label} ${page.label}`.toLowerCase();
      return terms.every((term) => text.includes(term));
    });
}

export interface HighlightSegment {
  text: string;
  matched: boolean;
}

export function splitHighlightSegments(text: string, query: string): HighlightSegment[] {
  const terms = Array.from(new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean)));
  if (terms.length === 0 || text.length === 0) {
    return [{ text, matched: false }];
  }

  const lower = text.toLowerCase();
  const mask = Array.from({ length: text.length }, () => false);

  for (const term of terms) {
    let start = 0;
    while (start < lower.length) {
      const index = lower.indexOf(term, start);
      if (index === -1) break;
      for (let i = index; i < index + term.length; i += 1) {
        mask[i] = true;
      }
      start = index + 1;
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const matched = mask[cursor];
    let end = cursor + 1;
    while (end < text.length && mask[end] === matched) {
      end += 1;
    }
    segments.push({ text: text.slice(cursor, end), matched });
    cursor = end;
  }
  return segments;
}
