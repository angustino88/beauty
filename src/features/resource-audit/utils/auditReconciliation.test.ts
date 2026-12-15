import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMissingItemsCsv,
  buildReconciliationCsv,
  computeAuditReconciliation,
  extractScopeLocations,
} from './auditReconciliation.ts';
import type { CatalogResource, SessionAuditEntry } from '../types.ts';

const CATALOG: CatalogResource[] = [
  {
    uid: 'u-1',
    resourceType: 'equipment',
    sku: 'CMP-0041',
    name: 'PC-ADAS-01',
    serialNumber: 'SN-1',
    status: 'active',
    condition: 'operational',
    location: 'Lab A102',
    expiresAt: null,
    updatedAt: '2026-12-12T10:00:00Z',
  },
  {
    uid: 'u-2',
    resourceType: 'bench',
    sku: 'BCH-01',
    name: 'ADAS Bench 01',
    serialNumber: '',
    status: 'active',
    condition: 'operational',
    location: 'Lab A102',
    expiresAt: null,
    updatedAt: '2026-12-12T10:00:00Z',
  },
  {
    uid: 'u-3',
    resourceType: 'equipment',
    sku: 'OSC-0118',
    name: 'Keysight Scope',
    serialNumber: 'MY612',
    status: 'active',
    condition: 'in_maintenance',
    location: 'Lab B204',
    expiresAt: null,
    updatedAt: '2026-12-12T10:00:00Z',
  },
];

function makeEntry(
  item: CatalogResource,
  result: SessionAuditEntry['result'],
  auditedAt: string,
  remarks = '',
): SessionAuditEntry {
  return {
    localId: `${item.uid}-${auditedAt}`,
    idempotencyKey: `idem-${item.uid}-${auditedAt}`,
    target: {
      uid: item.uid,
      sku: item.sku,
      name: item.name,
      resourceType: item.resourceType,
      serialNumber: item.serialNumber,
      status: item.status,
      condition: item.condition,
      location: item.location,
      expiresAt: item.expiresAt,
      source: 'catalog',
    },
    result,
    remarks,
    auditedAt,
    syncStatus: 'synced',
  };
}

test('extractScopeLocations groups and sorts unique non-empty locations', () => {
  const locations = extractScopeLocations(CATALOG);
  assert.deepEqual(locations, [
    { value: 'Lab A102', count: 2 },
    { value: 'Lab B204', count: 1 },
  ]);
});

test('computeAuditReconciliation detects missing items, latest verdicts, and out-of-scope scans', () => {
  const entries: SessionAuditEntry[] = [
    // Newest verdict for u-1 is FAIL (overrides older PASS)
    makeEntry(CATALOG[0], 'FAIL', '2026-12-12T12:05:00Z', 'Damaged cable'),
    makeEntry(CATALOG[0], 'PASS', '2026-12-12T12:00:00Z'),
    // u-3 is in Lab B204 (out of scope when auditing Lab A102)
    makeEntry(CATALOG[2], 'PASS', '2026-12-12T12:02:00Z'),
  ];

  const rec = computeAuditReconciliation(CATALOG, entries, { location: 'Lab A102' });
  assert.equal(rec.expectedTotal, 2);
  assert.equal(rec.auditedCount, 1);
  assert.equal(rec.missingCount, 1);
  assert.equal(rec.failCount, 1);
  assert.equal(rec.passCount, 0);
  assert.equal(rec.issueCount, 1);
  assert.equal(rec.outOfScopeCount, 1);
  assert.equal(rec.progressPct, 50);
  assert.equal(rec.missingItems[0].sku, 'BCH-01');
  assert.equal(rec.outOfScopeEntries[0].target.sku, 'OSC-0118');
  assert.equal(rec.byType.length, 2);
});

test('buildMissingItemsCsv and buildReconciliationCsv neutralize formulas and include MISSING status', () => {
  const rec = computeAuditReconciliation(
    CATALOG,
    [makeEntry(CATALOG[0], 'PASS', '2026-12-12T12:00:00Z', '=CMD()')],
    { location: 'Lab A102' },
  );

  const missingCsv = buildMissingItemsCsv(rec.missingItems, 'Lab A102');
  assert.ok(missingCsv.includes('MISSING'));
  assert.ok(missingCsv.includes('BCH-01'));
  assert.ok(!missingCsv.includes('CMP-0041'));

  const fullCsv = buildReconciliationCsv(rec, 'Lab A102');
  assert.ok(fullCsv.includes('PASS'));
  assert.ok(fullCsv.includes('MISSING'));
  assert.ok(fullCsv.includes("'=CMD()"));
});
