import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findNavigationPage,
  getNavigationSections,
  groupNavigationSections,
  navigationGroups,
  navigationSections,
  searchNavigationPages,
  sidebarSections,
  splitHighlightSegments,
} from './navigation.ts';
import {
  DEFAULT_SIDEBAR_WIDTH,
  MAX_PINNED_PAGES,
  MAX_RECENT_PAGES,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  clampSidebarWidth,
  recordRecentPath,
  resolveVisiblePaths,
  togglePinnedPath,
} from './navigationPrefs.ts';
import type { LabsPermission } from '../../features/auth/permissions.ts';

const nobody = () => false;
const everything = () => true;
const holding = (...held: LabsPermission[]) => (permission: LabsPermission) => held.includes(permission);

test('regular users see only public navigation, including in search', () => {
  const sections = getNavigationSections(nobody);
  assert.deepEqual(sections.map(({ key }) => key), [
    'dashboard', '3d-dashboard', 'leaderboard', 'site-map', 'booking-calendar', 'my-bookings', 'get-started', 'help',
  ]);
  assert.equal(searchNavigationPages('equipment', sections).length, 0);
  assert.equal(findNavigationPage('/spaces/station', sections), undefined);
});

test('menu wording is in sentence case', () => {
  const labels = [...navigationGroups, ...navigationSections, ...navigationSections.flatMap(({ pages }) => pages)]
    .map(({ label }) => label);
  // After the first word, a capital is allowed only in an abbreviation such as 3D or 5S.
  assert.deepEqual(labels.filter((label) => !/^[A-Z\d]/.test(label) || /\s[A-Z][a-z]/.test(label)), []);
});

test('5S audit is listed for people who can conduct audits', () => {
  assert.ok(getNavigationSections(holding('five_s_audit.conduct')).some(({ key }) => key === 'five-s'));
  assert.equal(findNavigationPage('/five-s', getNavigationSections(nobody)), undefined);
  // One entry: fixes, schedules and checklists are tabs on the page.
  const sections = getNavigationSections(everything);
  assert.equal(sections.find(({ key }) => key === 'five-s')?.pages.length, 1);
  assert.equal(findNavigationPage('/five-s/fixes', sections)?.page.path, '/five-s');
});

test('only lab administrators see the assistant documents and usage', () => {
  for (const path of ['/assistant-documents', '/assistant-usage']) {
    assert.ok(findNavigationPage(path, getNavigationSections(holding('workbook.import'))));
    assert.equal(findNavigationPage(path, getNavigationSections(holding('lab_operations.manage'))), undefined);
  }
});

test('software needs the agent permission, not the inventory one', () => {
  for (const path of ['/software', '/software/catalog', '/software/computers', '/software/deployments', '/software/updates']) {
    assert.equal(findNavigationPage(path, getNavigationSections(holding('agent.manage')))?.page.path, path);
    assert.equal(findNavigationPage(path, getNavigationSections(holding('lab_operations.manage'))), undefined);
  }
});

test('key management needs the key booking permission', () => {
  const sections = getNavigationSections(holding('key_booking.manage_own'));
  assert.ok(sections.some(({ key }) => key === 'keys'));
  assert.equal(findNavigationPage('/keys', getNavigationSections(nobody)), undefined);
});

test('coordinator navigation retains all destinations and promotes frequent pages', () => {
  const sections = getNavigationSections(everything);
  assert.equal(sections.length, 20);
  const paths = sections.flatMap(({ pages }) => pages.map(({ path }) => path));
  assert.equal(paths.length, 47);
  assert.equal(new Set(paths).size, paths.length);
  assert.deepEqual(sections.slice(0, 6).map(({ pages }) => pages[0].path), [
    '/dashboard', '/dashboard/3d', '/leaderboard', '/dashboard/map', '/booking-calendar', '/my-bookings',
  ]);
  assert.ok(sections.slice(0, 6).every(({ pages }) => pages.length === 1));
  assert.deepEqual(sections.slice(0, 4).map(({ pages }) => pages[0].icon), [
    'dashboard', '3d-dashboard', 'leaderboard', 'site-map',
  ]);
  assert.ok(sections.every(({ pages }) => pages.every(({ icon }) => icon)));
});

test('deep links select the most specific page and its section', () => {
  const sections = getNavigationSections(everything);
  assert.equal(findNavigationPage('/dashboard/3d', sections)?.page.path, '/dashboard/3d');
  assert.equal(findNavigationPage('/spaces/station/42', sections)?.section.key, 'spaces');
  assert.equal(findNavigationPage('/service-desk/42', sections)?.page.path, '/service-desk');
  assert.equal(findNavigationPage('/audit', sections)?.section.key, 'audit');
  assert.equal(findNavigationPage('/dashboard-not-a-route', sections), undefined);
});

test('search matches page and section names regardless of case or whitespace', () => {
  const sections = getNavigationSections(everything);
  assert.equal(searchNavigationPages('  EQUIPMENT   licenses ', sections)[0]?.page.path, '/lab-equipment/license');
  assert.equal(searchNavigationPages('finance', sections).length, 2);
  assert.deepEqual(
    searchNavigationPages('procurement', sections).map(({ page }) => page.path),
    ['/requisitions', '/receiving'],
  );
  assert.equal(searchNavigationPages('no-such-page', sections).length, 0);
});

test('each section follows its own permission', () => {
  const operator = getNavigationSections(holding('lab_operations.manage')).map(({ key }) => key);
  assert.ok(operator.includes('spaces'));
  assert.ok(operator.includes('equipment'));
  assert.ok(operator.includes('audit'));
  assert.ok(!operator.includes('finance'));
  assert.ok(!operator.includes('procurement'));

  const finance = getNavigationSections(holding('finance.manage')).map(({ key }) => key);
  assert.ok(finance.includes('finance'));
  assert.ok(!finance.includes('procurement'));
  assert.ok(!finance.includes('spaces'));
  assert.ok(!finance.includes('audit'));

  // Procurement opens with any one of its permissions; the finance pages stay with finance.manage.
  for (const permission of ['procurement.request', 'procurement.receive', 'procurement.view_all'] as const) {
    const keys = getNavigationSections(holding(permission)).map(({ key }) => key);
    assert.ok(keys.includes('procurement'), permission);
    assert.ok(!keys.includes('finance'), permission);
  }
});

test('groupNavigationSections organizes sections into non-empty domain groups', () => {
  const publicGroups = groupNavigationSections(getNavigationSections(nobody));
  assert.deepEqual(publicGroups.map(({ key }) => key), ['overview', 'booking', 'support']);

  const allGroups = groupNavigationSections(getNavigationSections(everything));
  assert.deepEqual(allGroups.map(({ key }) => key), [
    'overview', 'booking', 'inventory', 'upkeep', 'monitoring', 'finance', 'support',
  ]);
  const inventory = allGroups.find(({ key }) => key === 'inventory');
  assert.deepEqual(inventory?.sections.map(({ key }) => key), ['spaces', 'equipment', 'software']);
  const upkeep = allGroups.find(({ key }) => key === 'upkeep');
  assert.deepEqual(upkeep?.sections.map(({ key }) => key), ['audit', 'five-s', 'maintenance']);
  const monitoring = allGroups.find(({ key }) => key === 'monitoring');
  assert.deepEqual(monitoring?.sections.map(({ key }) => key), ['telemetry', 'insights']);
  const totalGroupedSections = allGroups.reduce((sum, group) => sum + group.sections.length, 0);
  assert.equal(totalGroupedSections, 20);
});

test('splitHighlightSegments highlights matched query terms case-insensitively', () => {
  assert.deepEqual(splitHighlightSegments('Booking Calendar', 'cal'), [
    { text: 'Booking ', matched: false },
    { text: 'Cal', matched: true },
    { text: 'endar', matched: false },
  ]);
  assert.deepEqual(splitHighlightSegments('Finance Report', 'fin rep'), [
    { text: 'Fin', matched: true },
    { text: 'ance ', matched: false },
    { text: 'Rep', matched: true },
    { text: 'ort', matched: false },
  ]);
  assert.deepEqual(splitHighlightSegments('Dashboard', '   '), [
    { text: 'Dashboard', matched: false },
  ]);
});

test('pinned and recent path helpers enforce limits, deduplication, and permissions', () => {
  let pinned: string[] = [];
  pinned = togglePinnedPath(pinned, '/dashboard');
  pinned = togglePinnedPath(pinned, '/spaces/station');
  assert.deepEqual(pinned, ['/spaces/station', '/dashboard']);
  assert.deepEqual(togglePinnedPath(pinned, '/dashboard'), ['/spaces/station']);

  let capped: string[] = [];
  for (let i = 0; i < MAX_PINNED_PAGES + 3; i += 1) {
    capped = togglePinnedPath(capped, `/p/${i}`);
  }
  assert.equal(capped.length, MAX_PINNED_PAGES);

  let recent: string[] = [];
  for (let i = 0; i < MAX_RECENT_PAGES + 2; i += 1) {
    recent = recordRecentPath(recent, `/r/${i}`);
  }
  assert.equal(recent.length, MAX_RECENT_PAGES);
  recent = recordRecentPath(recent, '/r/2');
  assert.equal(recent[0], '/r/2');
  assert.equal(recent.filter((p) => p === '/r/2').length, 1);

  const publicSections = getNavigationSections(nobody);
  const resolved = resolveVisiblePaths(['/spaces/station', '/dashboard', '/missing'], publicSections);
  assert.deepEqual(resolved.map(({ page }) => page.path), ['/dashboard']);
});

test('clampSidebarWidth enforces min/max bounds and falls back on invalid values', () => {
  assert.equal(clampSidebarWidth(100), MIN_SIDEBAR_WIDTH);
  assert.equal(clampSidebarWidth(500), MAX_SIDEBAR_WIDTH);
  assert.equal(clampSidebarWidth(274.6), 275);
  assert.equal(clampSidebarWidth(Number.NaN), DEFAULT_SIDEBAR_WIDTH);
  assert.equal(clampSidebarWidth(Number.POSITIVE_INFINITY), DEFAULT_SIDEBAR_WIDTH);
});

test('sidebar shortcuts preserve every permitted destination exactly once', () => {
  for (const can of [nobody, everything, holding('procurement.request'), holding('finance.manage')]) {
    const sections = getNavigationSections(can);
    const sidebar = sidebarSections(sections);
    assert.deepEqual(sidebar.flatMap(s => s.pages), sections.flatMap(s => s.pages));
    assert.ok(sidebar.every(s => s.pages.length !== 2));
  }
  const direct = sidebarSections(getNavigationSections(everything))
    .filter(s => s.pages.length === 1).map(s => s.pages[0].path);
  for (const path of ['/lab-equipment/license', '/requisitions', '/receiving', '/expenses',
    '/finance-report', '/lab-analytics', '/lab-monitoring']) {
    assert.ok(direct.includes(path), path);
  }
});
