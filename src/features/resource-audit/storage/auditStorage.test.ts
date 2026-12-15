import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCatalogStats,
  mapWireCatalogItem,
  mergeCatalogDelta,
  normalizeCatalogResourceType,
} from './auditStorage.ts';
import type { CatalogResource } from '../types.ts';

test('mergeCatalogDelta upserts active items and deletes tombstones by uid', () => {
  const initial = new Map<string, CatalogResource>([
    [
      'u-1',
      mapWireCatalogItem({
        uid: 'u-1',
        resource_type: { value: 'equipment', label: 'Equipment' },
        sku: 'CMP-01',
        name: 'Old Name',
        serial_number: 'SN-1',
        status: 'active',
        condition: 'operational',
        location: 'Room A',
      }),
    ],
    [
      'u-2',
      mapWireCatalogItem({
        uid: 'u-2',
        resource_type: { value: 'bench', label: 'Bench' },
        sku: 'BCH-01',
        name: 'Bench 1',
      }),
    ],
  ]);

  const merged = mergeCatalogDelta(initial, [
    {
      uid: 'u-1',
      resource_type: { value: 'equipment', label: 'Equipment' },
      sku: 'CMP-01',
      name: 'Renamed Scope',
      is_deleted: false,
    },
    {
      uid: 'u-2',
      resource_type: { value: 'bench', label: 'Bench' },
      sku: 'BCH-01',
      name: 'Bench 1',
      is_deleted: true,
    },
    {
      uid: 'u-3',
      resource_type: { value: 'room', label: 'Room' },
      sku: 'RM-101',
      name: 'Lab 101',
      is_deleted: false,
    },
  ]);

  assert.equal(merged.size, 2);
  assert.equal(merged.get('u-1')?.name, 'Renamed Scope');
  assert.equal(merged.has('u-2'), false);
  assert.equal(merged.get('u-3')?.resourceType, 'room');
});

test('computeCatalogStats aggregates resource counts by type and preserves lastSyncAt', () => {
  const items: CatalogResource[] = [
    mapWireCatalogItem({ uid: '1', resource_type: { value: 'equipment' }, sku: 'E1', name: 'E1' }),
    mapWireCatalogItem({ uid: '2', resource_type: { value: 'equipment' }, sku: 'E2', name: 'E2' }),
    mapWireCatalogItem({ uid: '3', resource_type: { value: 'bench' }, sku: 'B1', name: 'B1' }),
    mapWireCatalogItem({ uid: '4', resource_type: { value: 'license' }, sku: 'L1', name: 'L1' }),
  ];

  const stats = computeCatalogStats(items, '2026-12-12T08:00:00Z');
  assert.equal(stats.total, 4);
  assert.equal(stats.byType.equipment, 2);
  assert.equal(stats.byType.bench, 1);
  assert.equal(stats.byType.license, 1);
  assert.equal(stats.byType.room, 0);
  assert.equal(stats.byType.station, 0);
  assert.equal(stats.lastSyncAt, '2026-12-12T08:00:00Z');
  assert.equal(normalizeCatalogResourceType({ value: 'unknown' }), 'equipment');
});

test('mapWireCatalogItem maps Catalog v2 hierarchy, facets, and last_audit', () => {
  const mapped = mapWireCatalogItem({
    id: 42,
    uid: 'u-v2',
    resource_type: { value: 'equipment', label: 'Equipment' },
    sku: 'EQ-42',
    name: 'Rohde Analyzer',
    category: { id: 3, name: 'Analyzers' },
    kind: { id: 9, name: 'VNA' },
    department: { id: 2, name: 'RF Lab' },
    group: { id: 5, name: 'Bench Team' },
    owner: { id: 7, username: 'bob', display_name: 'Bob Tran' },
    hierarchy: {
      building: { id: 1, name: 'Bldg A' },
      room: { id: 10, uid: 'room-uid', name: 'Lab 101' },
      station: null,
      bench: { id: 20, uid: 'bench-uid', name: 'Bench 1' },
      parent_uid: 'bench-uid',
      location_path: 'Bldg A / Lab 101 / Bench 1',
    },
    last_audit: {
      audited_at: '2026-12-10T09:00:00Z',
      result: { value: 'MISSING', label: 'Missing' },
    },
  });

  assert.equal(mapped.id, 42);
  assert.equal(mapped.category?.name, 'Analyzers');
  assert.equal(mapped.kind?.name, 'VNA');
  assert.equal(mapped.department?.name, 'RF Lab');
  assert.equal(mapped.owner?.display_name, 'Bob Tran');
  assert.equal(mapped.hierarchy?.bench?.uid, 'bench-uid');
  assert.equal(mapped.hierarchy?.parentUid, 'bench-uid');
  assert.equal(mapped.location, 'Bldg A / Lab 101 / Bench 1');
  assert.equal(mapped.lastAudit?.result, 'MISSING');
});

