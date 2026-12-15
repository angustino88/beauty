import assert from 'node:assert/strict';
import test from 'node:test';
import type { CatalogResource } from '../types.ts';
import {
  buildLocalScopePreview,
  buildSessionHierarchyTree,
  buildSessionMissingCsv,
  buildSessionReportCsv,
  extractCatalogFacetOptions,
  filterSessionTree,
  type SessionItemNodeInput,
} from './auditTree.ts';

function makeSessionItem(overrides: Partial<SessionItemNodeInput> & { id: number; resource_uid: string }): SessionItemNodeInput {
  return {
    resource_object_id: overrides.id,
    resource_type: { value: 'equipment', label: 'Equipment' },
    membership: { value: 'expected', label: 'Expected' },
    status: { value: 'pending', label: 'Pending' },
    expected_parent_uid: null,
    expected_sku: `SKU-${overrides.id}`,
    expected_name: `Item ${overrides.id}`,
    expected_serial_number: '',
    expected_location_path: '',
    expected_category: '',
    expected_department: '',
    expected_group: '',
    latest_audit_id: null,
    scanned_at: null,
    scanned_by: null,
    remarks: '',
    ...overrides,
  };
}

test('buildSessionHierarchyTree builds Room -> Station -> Bench -> Equipment -> License tree with subtree counts', () => {
  const roomUid = '11111111-1111-4111-8111-111111111111';
  const stationUid = '22222222-2222-4222-8222-222222222222';
  const benchUid = '33333333-3333-4333-8333-333333333333';
  const eqUid = '44444444-4444-4444-8444-444444444444';
  const licUid = '55555555-5555-4555-8555-555555555555';
  const unexpectedUid = '66666666-6666-4666-8666-666666666666';

  const items: SessionItemNodeInput[] = [
    makeSessionItem({
      id: 1,
      resource_uid: roomUid,
      resource_type: { value: 'room', label: 'Room' },
      status: { value: 'pass', label: 'Pass' },
      expected_name: 'RF Lab 101',
    }),
    makeSessionItem({
      id: 2,
      resource_uid: stationUid,
      resource_type: { value: 'station', label: 'Station' },
      status: { value: 'pending', label: 'Pending' },
      expected_parent_uid: roomUid,
      expected_name: 'RF Station A',
    }),
    makeSessionItem({
      id: 3,
      resource_uid: benchUid,
      resource_type: { value: 'bench', label: 'Bench' },
      status: { value: 'pass', label: 'Pass' },
      expected_parent_uid: stationUid,
      expected_name: 'Bench A-1',
    }),
    makeSessionItem({
      id: 4,
      resource_uid: eqUid,
      resource_type: { value: 'equipment', label: 'Equipment' },
      status: { value: 'fail', label: 'Fail' },
      expected_parent_uid: benchUid,
      expected_name: 'Keysight Scope',
    }),
    makeSessionItem({
      id: 5,
      resource_uid: licUid,
      resource_type: { value: 'license', label: 'License' },
      status: { value: 'missing', label: 'Missing' },
      expected_parent_uid: eqUid,
      expected_name: 'MATLAB DSP Toolbox',
    }),
    makeSessionItem({
      id: 6,
      resource_uid: unexpectedUid,
      resource_type: { value: 'equipment', label: 'Equipment' },
      membership: { value: 'unexpected', label: 'Unexpected' },
      status: { value: 'pass', label: 'Pass' },
      expected_name: 'Stray Meter',
    }),
  ];

  const tree = buildSessionHierarchyTree(items);
  assert.equal(tree.length, 1);

  const root = tree[0];
  assert.equal(root.item.resource_uid, roomUid);
  assert.equal(root.expectedCount, 5);
  assert.equal(root.auditedCount, 4);
  assert.equal(root.pendingCount, 1);
  assert.equal(root.passCount, 2);
  assert.equal(root.failCount, 1);
  assert.equal(root.missingCount, 1);
  assert.equal(root.issueCount, 2);

  const stationNode = root.children[0];
  assert.equal(stationNode.item.resource_uid, stationUid);
  assert.equal(stationNode.expectedCount, 4);

  const benchNode = stationNode.children[0];
  assert.equal(benchNode.item.resource_uid, benchUid);
  assert.equal(benchNode.expectedCount, 3);

  const eqNode = benchNode.children[0];
  assert.equal(eqNode.item.resource_uid, eqUid);
  assert.equal(eqNode.children[0].item.resource_uid, licUid);

  // Filter keeps ancestor chain when descendant matches
  const missingOnly = filterSessionTree(
    tree,
    (item) => item.status?.value === 'missing',
  );
  assert.equal(missingOnly.length, 1);
  assert.equal(missingOnly[0].children[0].children[0].children[0].children[0].item.resource_uid, licUid);
});

const SAMPLE_CATALOG: CatalogResource[] = [
  {
    id: 10,
    uid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    resourceType: 'room',
    sku: 'RM-101',
    name: 'RF Lab 101',
    serialNumber: '',
    status: 'active',
    condition: 'operational',
    department: { id: 1, name: 'RF Engineering' },
    hierarchy: {
      building: { id: 100, name: 'Bldg A' },
      room: { id: 10, uid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', name: 'RF Lab 101' },
      station: null,
      bench: null,
      parentUid: null,
      locationPath: 'Bldg A / RF Lab 101',
    },
    location: 'Bldg A / RF Lab 101',
    expiresAt: null,
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 20,
    uid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    resourceType: 'bench',
    sku: 'BN-A1',
    name: 'Bench A-1',
    serialNumber: '',
    status: 'active',
    condition: 'operational',
    category: { id: 7, name: 'RF Test Benches' },
    department: { id: 1, name: 'RF Engineering' },
    hierarchy: {
      building: { id: 100, name: 'Bldg A' },
      room: { id: 10, uid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', name: 'RF Lab 101' },
      station: null,
      bench: { id: 20, uid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', name: 'Bench A-1' },
      parentUid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      locationPath: 'Bldg A / RF Lab 101 / Bench A-1',
    },
    location: 'Bldg A / RF Lab 101 / Bench A-1',
    expiresAt: null,
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 30,
    uid: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    resourceType: 'equipment',
    sku: 'EQ-001',
    name: 'Keysight Scope',
    serialNumber: 'SN-123',
    status: 'active',
    condition: 'operational',
    category: { id: 5, name: 'Oscilloscopes' },
    kind: { id: 12, name: 'Digital Storage' },
    department: { id: 1, name: 'RF Engineering' },
    owner: { id: 9, username: 'alice', display_name: 'Alice Nguyen' },
    hierarchy: {
      building: { id: 100, name: 'Bldg A' },
      room: { id: 10, uid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', name: 'RF Lab 101' },
      station: null,
      bench: { id: 20, uid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', name: 'Bench A-1' },
      parentUid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
      locationPath: 'Bldg A / RF Lab 101 / Bench A-1',
    },
    location: 'Bldg A / RF Lab 101 / Bench A-1',
    expiresAt: null,
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 40,
    uid: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    resourceType: 'license',
    sku: 'LIC-001',
    name: 'MATLAB DSP',
    serialNumber: '',
    status: 'active',
    condition: '',
    category: { id: 8, name: 'EDA Software' },
    hierarchy: {
      building: { id: 100, name: 'Bldg A' },
      room: { id: 10, uid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', name: 'RF Lab 101' },
      station: null,
      bench: { id: 20, uid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', name: 'Bench A-1' },
      parentUid: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      locationPath: 'Bldg A / RF Lab 101 / Bench A-1',
    },
    location: 'Bldg A / RF Lab 101 / Bench A-1',
    expiresAt: '2027-06-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

test('extractCatalogFacetOptions extracts containers, categories, departments, and owners', () => {
  const facets = extractCatalogFacetOptions(SAMPLE_CATALOG);
  assert.equal(facets.buildings.length, 1);
  assert.equal(facets.rooms.length, 1);
  assert.equal(facets.benches.length, 1);
  assert.equal(facets.equipmentCategories[0].name, 'Oscilloscopes');
  assert.equal(facets.benchGroups[0].name, 'RF Test Benches');
  assert.equal(facets.licenseCategories[0].name, 'EDA Software');
  assert.equal(facets.departments[0].name, 'RF Engineering');
  assert.equal(facets.owners[0].username, 'alice');
});

test('buildLocalScopePreview expands bench setup with licenses and supports exact custom picks', () => {
  const benchSetup = buildLocalScopePreview(SAMPLE_CATALOG, {
    scopeKind: 'container',
    rootBenchId: 20,
    includeDescendants: true,
    includeLicenses: true,
  });
  assert.equal(benchSetup.totalCount, 3);
  assert.deepEqual(benchSetup.byType, { bench: 1, equipment: 1, license: 1 });

  const benchNoLicenses = buildLocalScopePreview(SAMPLE_CATALOG, {
    scopeKind: 'container',
    rootBenchId: 20,
    includeDescendants: true,
    includeLicenses: false,
  });
  assert.equal(benchNoLicenses.totalCount, 2);

  const exactPick = buildLocalScopePreview(SAMPLE_CATALOG, {
    scopeKind: 'custom',
    resourceUids: ['cccccccc-cccc-4ccc-8ccc-ccccccccccc1'],
    includeDescendants: false,
  });
  assert.equal(exactPick.totalCount, 1);
  assert.equal(exactPick.sampleItems[0].sku, 'EQ-001');

  const categoryFilter = buildLocalScopePreview(SAMPLE_CATALOG, {
    scopeKind: 'filter',
    equipmentCategoryId: 5,
  });
  assert.equal(categoryFilter.totalCount, 1);
});

test('buildSessionReportCsv and buildSessionMissingCsv neutralize spreadsheet formulas', () => {
  const items: SessionItemNodeInput[] = [
    makeSessionItem({
      id: 1,
      resource_uid: 'uid-1',
      status: { value: 'missing', label: 'Missing' },
      expected_name: '=CMD()',
      remarks: '+malicious',
    }),
    makeSessionItem({
      id: 2,
      resource_uid: 'uid-2',
      status: { value: 'pass', label: 'Pass' },
      expected_name: 'Good Asset',
    }),
  ];

  const fullCsv = buildSessionReportCsv({ title: 'Bench A-1 Setup' }, items);
  assert.ok(fullCsv.includes("'=CMD()"));
  assert.ok(fullCsv.includes("'+malicious"));
  assert.ok(fullCsv.includes('Good Asset'));

  const missingCsv = buildSessionMissingCsv({ title: 'Bench A-1 Setup' }, items);
  assert.ok(missingCsv.includes("'=CMD()"));
  assert.ok(!missingCsv.includes('Good Asset'));
});
