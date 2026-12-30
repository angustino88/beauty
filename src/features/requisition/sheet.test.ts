import test from 'node:test';
import assert from 'node:assert/strict';
import { canRebase, cellValue, displayValue, isNewLineReady, parseCell, parseTsv, planFillEmpty, planPaste, setNewLineCell, toTsv, type NewLine } from './sheet.ts';
import { mapRequisitionLiveMessage, mapRequisitionPresence } from './mapper.ts';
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

test('cells read amounts and numbers the way spreadsheets write them', () => {
  assert.deepEqual(parseCell('unit_price', '1,234.50', priorities), { ok: true, value: '1234.50' });
  assert.deepEqual(parseCell('unit_price', '1.234,5', priorities), { ok: true, value: '1234.50' });
  assert.deepEqual(parseCell('unit_price', '€ 12', priorities), { ok: true, value: '12.00' });
  assert.deepEqual(parseCell('unit_price', '12,5', priorities), { ok: true, value: '12.50' });
  assert.deepEqual(parseCell('unit_price', '', priorities), { ok: true, value: '0.00' });
  assert.equal(parseCell('unit_price', '-3', priorities).ok, false);
  assert.equal(parseCell('unit_price', '1.234', priorities).ok, false);
  assert.deepEqual(parseCell('quantity', ' 1,200 ', priorities), { ok: true, value: 1200 });
  assert.equal(parseCell('quantity', '0', priorities).ok, false);
  assert.equal(parseCell('quantity', '2.5', priorities).ok, false);
});

test('cells keep required text, clear optional text and match priorities by name or code', () => {
  assert.equal(parseCell('description', '  ', priorities).ok, false);
  assert.deepEqual(parseCell('purpose', ' ', priorities), { ok: true, value: null });
  assert.deepEqual(parseCell('notes', '', priorities), { ok: true, value: '' });
  assert.deepEqual(parseCell('unit', '', priorities), { ok: true, value: null });
  assert.deepEqual(parseCell('priority_id', 'urgent', priorities), { ok: true, value: 2 });
  assert.deepEqual(parseCell('priority_id', 'Normal', priorities), { ok: true, value: 1 });
  assert.equal(parseCell('priority_id', 'whenever', priorities).ok, false);
  assert.equal(displayValue('priority_id', 2, priorities), 'Urgent');
  assert.equal(displayValue('unit_price', '1234.5', priorities), '1,234.50');
  assert.equal(displayValue('unit_price', '1234500', priorities, 'VND'), '1,234,500');
});

test('clipboard text round-trips, including quoted tabs, newlines and quotes', () => {
  const rows = [['Trays "large"', '2'], ['Multi\nline', 'a\tb']];
  assert.deepEqual(parseTsv(toTsv(rows)), rows);
  assert.deepEqual(parseTsv('a\tb\r\nc\td\r\n'), [['a', 'b'], ['c', 'd']]);
  assert.deepEqual(parseTsv('only'), [['only']]);
});

test('paste updates changed cells, appends described rows and reports invalid cells', () => {
  const lines = [line(1), line(2, { quantity: 4 })];
  const plan = planPaste(lines, 0, 1, [['2', 'pcs', 'x'], ['4', 'pcs', '3'], ['', '', ''], ['2', '', '1']], priorities);
  assert.deepEqual(plan.errors, [{ row: 0, field: 'unit_price', error: 'Enter an amount such as 12.50' }]);
  // The first row still changes its quantity; the second only its price (quantity and unit already match).
  assert.deepEqual(plan.updates.map((u) => [u.item.id, u.patch]), [[1, { quantity: 2 }], [2, { unit_price: '3.00' }]]);
  // Rows below the last line need a description (column 0), which this paste does not cover; blank rows are ignored.
  assert.deepEqual(plan.creates, []);
  assert.equal(plan.skippedRows, 1);

  const append = planPaste(lines, 2, 0, [['New tray', '3', '', '1.5']], priorities);
  assert.deepEqual(append.creates, [{ quantity: 3, unit_price: '1.50', unit: null, description: 'New tray' }]);
});

test('a lost race is retried only when nobody changed the same fields', () => {
  const base = line(1);
  const otherCell = line(1, { quantity: 9, version: 2 });
  const sameCell = line(1, { unit_price: '4.00', version: 2 });
  assert.equal(canRebase(base, otherCell, ['unit_price']), true);
  assert.equal(canRebase(base, sameCell, ['unit_price']), false);
  assert.equal(cellValue(line(1, { unit: '' }), 'unit'), null);
});

test('live messages and presence read who edits which cell', () => {
  const editing = [{ user: { id: 3, username: 'ben', display_name: 'Ben' }, item_id: 7, field: { value: 'quantity', label: 'Quantity' }, is_typing: true }];
  assert.deepEqual(mapRequisitionLiveMessage({ type: 'requisition.presence', online: [{ id: 3, username: 'ben', display_name: 'Ben' }], editing }), {
    kind: 'presence',
    online: [{ id: 3, username: 'ben', display_name: 'Ben' }],
    editing: [{ user: { id: 3, username: 'ben', display_name: 'Ben' }, item_id: 7, field: 'quantity', is_typing: true }],
  });
  assert.deepEqual(
    mapRequisitionLiveMessage({ type: 'requisition.changed', version: 4, item_id: 7, item_ids: [7], action: 'item_update', actor: { id: 3, username: 'ben', display_name: 'Ben' } }),
    { kind: 'changed', version: 4, item_id: 7, item_ids: [7], action: 'item_update', actor: { id: 3, username: 'ben', display_name: 'Ben' } },
  );
  assert.equal(mapRequisitionLiveMessage({ type: 'heartbeat' }), null);
  assert.deepEqual(mapRequisitionPresence({ data: { version: 2, online: [], editing: [{ user: { id: 1 }, item_id: 1, field: 'secret' }] } }).editing, []);
});

test('a pasted new row with an invalid cell is reported as rejected instead of disappearing', () => {
  const plan = planPaste([line(1)], 0, 0, [['Line 1', '2'], ['Tray', '3'], ['Rack', 'three'], ['', '4']], priorities);
  assert.deepEqual(plan.creates.map((create) => create.description), ['Tray']);
  assert.deepEqual(plan.rejected, [2, 3]);
});

test('a new line collects its cells across the row and is ready once it has an item name', () => {
  let draft: NewLine = {};
  const type = (field: Parameters<typeof setNewLineCell>[1], text: string) => {
    const result = setNewLineCell(draft, field, text, priorities);
    assert.equal(result.ok, true);
    if (result.ok) draft = result.line;
  };
  type('quantity', '5');
  assert.equal(isNewLineReady(draft), false);
  type('description', ' Probe A ');
  type('unit_price', '12.5');
  type('notes', 'typo');
  type('notes', '');
  assert.equal(isNewLineReady(draft), true);
  assert.deepEqual(draft, { quantity: 5, description: 'Probe A', unit_price: '12.50' });
  assert.deepEqual(setNewLineCell(draft, 'quantity', 'many', priorities), { ok: false, error: 'Enter a whole number' });
});

test('filling the empty cells of a column leaves filled cells alone', () => {
  const plan = planFillEmpty([line(1), line(2, { purpose: undefined }), line(3, { purpose: '' })], 'purpose', ' EMC tests ', priorities);
  assert.equal(plan.ok, true);
  if (plan.ok) assert.deepEqual(plan.updates.map((update) => [update.item.id, update.patch]), [[2, { purpose: 'EMC tests' }], [3, { purpose: 'EMC tests' }]]);
  assert.equal(planFillEmpty([line(1)], 'purpose', '  ', priorities).ok, false);
});
