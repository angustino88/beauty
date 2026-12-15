import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuditLogCsv,
  buildSessionAuditCsv,
  feedUsbScannerKey,
  hasRemarkChip,
  isShortcutBlockedByUsbBurst,
  isUnambiguousCatalogCode,
  matchCatalogResources,
  parseScanPayload,
  resolveSessionSyncStatus,
  sanitizeRawScan,
  searchCatalogTypeahead,
  toggleRemarkChip,
} from './parseScanPayload.ts';
import type { CatalogResource, SessionAuditEntry } from '../types.ts';

const SAMPLE_CATALOG: CatalogResource[] = [
  {
    uid: '550e8400-e29b-41d4-a716-446655440001',
    resourceType: 'equipment',
    sku: 'CMP-0041',
    name: 'PC-ADAS-01',
    serialNumber: 'SN-2025-8841',
    status: 'active',
    condition: 'operational',
    location: 'Lab A102 / ADAS HIL Bench 01',
    expiresAt: null,
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    uid: '550e8400-e29b-41d4-a716-446655440002',
    resourceType: 'bench',
    sku: 'BCH-ADAS-01',
    name: 'ADAS HIL Bench 01',
    serialNumber: '',
    status: 'active',
    condition: 'operational',
    location: 'Station North',
    expiresAt: null,
    updatedAt: '2026-12-01T10:00:00Z',
  },
];

test('parseScanPayload normalizes plain SKUs, UUIDs, URLs, JSON, prefixed strings, and HID control chars', () => {
  assert.equal(sanitizeRawScan('\u0002CMP-0041\r\n\u0003'), 'CMP-0041');

  assert.deepEqual(parseScanPayload('  CMP-0041\r\n'), {
    kind: 'sku',
    value: 'CMP-0041',
    raw: '  CMP-0041\r\n',
  });

  assert.deepEqual(parseScanPayload('550E8400-E29B-41D4-A716-446655440001'), {
    kind: 'uid',
    value: '550e8400-e29b-41d4-a716-446655440001',
    raw: '550E8400-E29B-41D4-A716-446655440001',
  });

  assert.equal(
    parseScanPayload('https://labmango.internal/api/labs/resources/sku/CMP-0041/audits').value,
    'CMP-0041',
  );
  assert.equal(
    parseScanPayload('https://labmango.internal/audit?uid=550e8400-e29b-41d4-a716-446655440001').kind,
    'uid',
  );
  assert.equal(parseScanPayload('{"sku":"BCH-ADAS-01"}').value, 'BCH-ADAS-01');
  assert.equal(parseScanPayload('SKU:CMP-0041').value, 'CMP-0041');
  assert.equal(parseScanPayload('   ').kind, 'empty');
});

test('matchCatalogResources resolves exact UID, SKU, serial number, and partial queries', () => {
  const byUid = matchCatalogResources(
    SAMPLE_CATALOG,
    parseScanPayload('550e8400-e29b-41d4-a716-446655440001'),
  );
  assert.equal(byUid.matchKind, 'uid_exact');
  assert.equal(byUid.exact?.sku, 'CMP-0041');

  const bySku = matchCatalogResources(SAMPLE_CATALOG, parseScanPayload('cmp-0041'));
  assert.equal(bySku.matchKind, 'sku_exact');
  assert.equal(bySku.exact?.uid, SAMPLE_CATALOG[0].uid);

  const bySerial = matchCatalogResources(SAMPLE_CATALOG, parseScanPayload('sn-2025-8841'));
  assert.equal(bySerial.matchKind, 'serial_exact');
  assert.equal(bySerial.exact?.sku, 'CMP-0041');

  const byPartial = matchCatalogResources(SAMPLE_CATALOG, parseScanPayload('ADAS'));
  assert.equal(byPartial.matchKind, 'partial');
  assert.equal(byPartial.exact, null);
  assert.equal(byPartial.candidates.length, 2);
});

test('feedUsbScannerKey captures rapid USB HID bursts and ignores slow manual typing', () => {
  let state = { buffer: '', lastKeyTime: 0 };
  let t = 1000;
  for (const ch of 'CMP-0041') {
    const step = feedUsbScannerKey(state, ch, t);
    assert.equal(step.scannedValue, null);
    state = step.nextState;
    t += 12; // typical USB barcode scanner cadence
  }
  const done = feedUsbScannerKey(state, 'Enter', t + 10);
  assert.equal(done.scannedValue, 'CMP-0041');
  assert.equal(done.nextState.buffer, '');

  // Slow human typing (> 65ms between keys) should not emit a scanner burst
  let slowState = { buffer: '', lastKeyTime: 0 };
  let slowT = 2000;
  for (const ch of 'CMP') {
    slowState = feedUsbScannerKey(slowState, ch, slowT).nextState;
    slowT += 180;
  }
  assert.equal(feedUsbScannerKey(slowState, 'Enter', slowT + 180).scannedValue, null);
});

test('buildSessionAuditCsv neutralizes formula injection and escapes commas and quotes', () => {
  const entries: SessionAuditEntry[] = [
    {
      localId: '1',
      idempotencyKey: 'idem-1',
      serverId: 99,
      target: {
        uid: SAMPLE_CATALOG[0].uid,
        sku: 'CMP-0041',
        name: 'Scope, "Pro"',
        resourceType: 'equipment',
        serialNumber: 'SN-1',
        status: 'active',
        condition: 'operational',
        location: 'Lab A102',
        expiresAt: null,
        source: 'catalog',
      },
      result: 'FAIL',
      remarks: '=HYPERLINK("http://evil")',
      auditedAt: '2026-12-12T10:00:00Z',
      syncStatus: 'synced',
    },
  ];
  const csv = buildSessionAuditCsv(entries);
  assert.ok(csv.includes('"\'=HYPERLINK(""http://evil"")"') || csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes('"Scope, ""Pro"""'));
});

test('searchCatalogTypeahead ranks SKU prefixes above substring name/location matches', () => {
  assert.deepEqual(searchCatalogTypeahead(SAMPLE_CATALOG, 'c'), []);
  const skuPrefix = searchCatalogTypeahead(SAMPLE_CATALOG, 'CMP');
  assert.equal(skuPrefix.length, 1);
  assert.equal(skuPrefix[0].sku, 'CMP-0041');

  const adas = searchCatalogTypeahead(SAMPLE_CATALOG, 'ADAS');
  assert.equal(adas.length, 2);
  assert.equal(adas[0].sku, 'BCH-ADAS-01');
  assert.equal(adas[1].sku, 'CMP-0041');
});

test('toggleRemarkChip toggles semicolon-delimited chips on and off without corrupting notes', () => {
  let text = toggleRemarkChip('', 'Verified in place');
  assert.equal(text, 'Verified in place');
  assert.equal(hasRemarkChip(text, 'verified in place'), true);

  text = toggleRemarkChip(text, 'Needs calibration');
  assert.equal(text, 'Verified in place; Needs calibration');

  text = toggleRemarkChip(text, 'Verified in place');
  assert.equal(text, 'Needs calibration');
  assert.equal(hasRemarkChip(text, 'Verified in place'), false);
});

test('isShortcutBlockedByUsbBurst blocks rapid HID bursts and permits deliberate human presses', () => {
  assert.equal(isShortcutBlockedByUsbBurst(1050, 0), false);
  assert.equal(isShortcutBlockedByUsbBurst(1050, 1030), true);
  assert.equal(isShortcutBlockedByUsbBurst(1300, 1000), false);
});

test('resolveSessionSyncStatus transitions queued entries to synced once flushed from outbox', () => {
  const queuedEntry = { idempotencyKey: 'k-1', syncStatus: 'queued' as const };
  assert.equal(resolveSessionSyncStatus(queuedEntry, new Set(['k-1'])), 'queued');
  assert.equal(resolveSessionSyncStatus(queuedEntry, new Set()), 'synced');
  assert.equal(
    resolveSessionSyncStatus({ idempotencyKey: 'k-2', syncStatus: 'error' }, new Set()),
    'error',
  );
});

test('buildAuditLogCsv exports audit history rows with CWE-1236 formula protection', () => {
  const csv = buildAuditLogCsv([
    {
      id: 42,
      auditedAt: '2026-12-12T13:53:00Z',
      resourceType: 'equipment',
      resourceName: 'Keysight Scope',
      result: 'FAIL',
      auditor: 'Alex Chen',
      remarks: '=SUM(A1:A2)',
    },
  ]);
  assert.ok(csv.startsWith('Audit ID,Audited At,Resource Type,Resource Name,Result,Auditor,Remarks'));
  assert.ok(csv.includes("'=SUM(A1:A2)"));
});


test('isUnambiguousCatalogCode opens only complete, unique codes', () => {
  const catalog: CatalogResource[] = [
    ...SAMPLE_CATALOG,
    { ...SAMPLE_CATALOG[0], uid: '550e8400-e29b-41d4-a716-446655440003', sku: 'CMP-00412', serialNumber: '' },
  ];
  // Complete SKU / serial / UID that nothing else extends.
  assert.equal(isUnambiguousCatalogCode(catalog, 'bch-adas-01'), true);
  assert.equal(isUnambiguousCatalogCode(catalog, 'SN-2025-8841'), true);
  assert.equal(isUnambiguousCatalogCode(catalog, '550e8400-e29b-41d4-a716-446655440002'), true);
  // CMP-0041 exists, but CMP-00412 also starts with it: the user may still be typing.
  assert.equal(isUnambiguousCatalogCode(catalog, 'CMP-0041'), false);
  assert.equal(isUnambiguousCatalogCode(catalog, 'CMP-00412'), true);
  // Partial codes, names and unknown values wait for Enter.
  assert.equal(isUnambiguousCatalogCode(catalog, 'CMP-004'), false);
  assert.equal(isUnambiguousCatalogCode(catalog, 'PC-ADAS-01'), false);
  assert.equal(isUnambiguousCatalogCode(catalog, 'NOPE-1'), false);
  assert.equal(isUnambiguousCatalogCode(catalog, ''), false);
});

test('LOG labels resolve equipment offline, exactly and without ambiguity', () => {
  const catalog: CatalogResource[] = [
    { ...SAMPLE_CATALOG[0], logLabel: 'LOG-CMP-001' },
    SAMPLE_CATALOG[1],
    { ...SAMPLE_CATALOG[0], uid: '550e8400-e29b-41d4-a716-446655440004', sku: 'CMP-0099', serialNumber: '', logLabel: 'LOG-CMP-0012' },
  ];
  const byLabel = matchCatalogResources(catalog, parseScanPayload('log-cmp-001'));
  assert.equal(byLabel.matchKind, 'label_exact');
  assert.equal(byLabel.exact?.sku, 'CMP-0041');

  // LOG-CMP-0012 starts with LOG-CMP-001, so typing the shorter one waits for Enter.
  assert.equal(isUnambiguousCatalogCode(catalog, 'LOG-CMP-001'), false);
  assert.equal(isUnambiguousCatalogCode(catalog, 'LOG-CMP-0012'), true);

  assert.equal(searchCatalogTypeahead(catalog, 'LOG-CMP-0012')[0]?.sku, 'CMP-0099');
});
