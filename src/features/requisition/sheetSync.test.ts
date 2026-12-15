import test from 'node:test';
import assert from 'node:assert/strict';
import { fillGrid, planClear, rangeOf, rangeToTsv } from './sheet.ts';
import { mergeKnown, prepareBatch, rebase, type SheetChange } from './sheetSync.ts';
import { mapLineChangesResult } from './mapper.ts';
import type { IRequisitionItem } from './types';

const priorities = [
  { id: 1, code: 'normal', name: 'Normal' },
  { id: 2, code: 'urgent', name: 'Urgent' },
];

const line = (id: number, extra: Partial<IRequisitionItem> = {}): IRequisitionItem => ({
  id,
  description: `Line ${id}`,
  quantity: 1,
  unit: 'pcs',
  unit_price: '2.50',
  purpose: 'Calibration',
  notes: '',
  version: 1,
  created_at: '2026-12-01T00:00:00Z',
  ...extra,
});

test('known lines keep the newest version from either the list or a save', () => {
  const known = mergeKnown(new Map(), [line(1, { version: 3, notes: 'saved' })]);
  assert.equal(mergeKnown(known, [line(1, { version: 2, notes: 'stale list' })]).get(1)?.notes, 'saved');
  assert.equal(mergeKnown(known, [line(1, { version: 4, notes: 'newer' })]).get(1)?.notes, 'newer');
});

test('rebase sends untouched cells, skips identical ones and keeps real conflicts', () => {
  const latest = line(1, { version: 5, quantity: 4, notes: 'Ben', purpose: 'Mine already' });
  const { send, conflicts } = rebase(
    {
      kind: 'update',
      itemId: 1,
      patch: { description: 'New name', quantity: 2, purpose: 'Mine already' },
      expected: { description: 'Line 1', quantity: 1, purpose: 'Calibration' },
    },
    latest,
  );
  assert.deepEqual(send?.patch, { description: 'New name' });
  assert.deepEqual(conflicts, [{ itemId: 1, field: 'quantity', mine: 2, saved: 4 }]);
});

test('a batch merges edits of one line, defaults new lines and reports removed ones', () => {
  const known = new Map([
    [1, line(1, { version: 7 })],
    [2, line(2, { version: 2 })],
  ]);
  const changes: SheetChange[] = [
    { kind: 'update', itemId: 1, patch: { quantity: 3 }, expected: { quantity: 1 } },
    { kind: 'update', itemId: 1, patch: { unit_price: '9.5' }, expected: { unit_price: '2.50' } },
    { kind: 'create', patch: { description: 'Gloves' } },
    { kind: 'delete', itemId: 2, version: 2 },
    { kind: 'update', itemId: 2, patch: { notes: 'gone anyway' }, expected: { notes: '' } },
    { kind: 'update', itemId: 9, patch: { notes: 'x' }, expected: { notes: '' } },
  ];
  const batch = prepareBatch(changes, known, 'USD');
  assert.deepEqual(batch.body.updates, [{ item_id: 1, version: 7, quantity: 3, unit_price: { amount: '9.5', currency: 'USD' } }]);
  assert.deepEqual(batch.body.creates, [{ quantity: 1, unit: 'pcs', unit_price: { amount: '0.00', currency: 'USD' }, description: 'Gloves' }]);
  assert.deepEqual(batch.body.deletes, [{ item_id: 2, version: 2 }]);
  assert.deepEqual(batch.removed, [9]);
  assert.equal(batch.sent.length, 3);
});

test('ranges copy as tab-separated text and clear only optional cells', () => {
  const lines = [line(1, { notes: 'a\tb' }), line(2, { priority_id: 2 })];
  const all = rangeOf({ row: 0, col: 0 }, { row: 1, col: 6 });
  const tsv = rangeToTsv(lines, all, priorities);
  assert.equal(tsv.split('\n').length, 2);
  assert.match(tsv, /"a\tb"/);
  const cleared = planClear(lines, all, priorities);
  for (const update of cleared) {
    assert.ok(!('description' in update.patch) && !('quantity' in update.patch) && !('unit_price' in update.patch));
  }
  assert.deepEqual(cleared.find((u) => u.item.id === 2)?.fields.includes('priority_id'), true);
});

test('one copied value fills a selected range', () => {
  assert.deepEqual(fillGrid('5', rangeOf({ row: 0, col: 1 }, { row: 2, col: 1 })), [['5'], ['5'], ['5']]);
  assert.equal(fillGrid('5', rangeOf({ row: 0, col: 1 }, { row: 0, col: 1 })), null);
  assert.equal(fillGrid('5\t6', rangeOf({ row: 0, col: 1 }, { row: 2, col: 1 })), null);
});

test('batch results read lines, removals and conflicts with known reasons only', () => {
  const result = mapLineChangesResult({
    data: {
      updated: [line(1, { version: 2 })],
      created: [],
      deleted: [4, 'x'],
      conflicts: [
        { item_id: 3, reason: { value: 'changed', label: 'Changed' }, current: line(3, { version: 9 }) },
        { item_id: 5, reason: { value: 'removed', label: 'Removed' }, current: null },
        { item_id: 6, reason: 'bogus', current: null },
      ],
    },
  });
  assert.equal(result.updated[0].version, 2);
  assert.deepEqual(result.deleted, [4]);
  assert.deepEqual(result.conflicts.map((c) => [c.item_id, c.reason, c.current?.version ?? null]), [
    [3, 'changed', 9],
    [5, 'removed', null],
  ]);
});
