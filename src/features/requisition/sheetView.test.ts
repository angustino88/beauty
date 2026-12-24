import test from 'node:test';
import assert from 'node:assert/strict';
import { arrangeView, describeChange, fillTarget, isViewActive, planFill, rangeOf, rowsInView } from './sheet.ts';
import { restorableChanges, QUEUE_TTL_MS } from './sheetSync.ts';
import { mapLineCellChanges } from './mapper.ts';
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

test('the fill handle stretches along the axis the pointer moved furthest, within the lines', () => {
  const source = rangeOf({ row: 1, col: 1 }, { row: 1, col: 1 });
  assert.equal(fillTarget(source, { row: 1, col: 1 }, 5), null);
  assert.deepEqual(fillTarget(source, { row: 9, col: 2 }, 5), { top: 1, bottom: 5, left: 1, right: 1 });
  assert.deepEqual(fillTarget(source, { row: 0, col: 1 }, 5), { top: 0, bottom: 1, left: 1, right: 1 });
  assert.deepEqual(fillTarget(source, { row: 2, col: 4 }, 5), { top: 1, bottom: 1, left: 1, right: 4 });
});

test('filling repeats the source pattern and skips cells that already match', () => {
  const lines = [line(1, { quantity: 5 }), line(2, { quantity: 6 }), line(3), line(4, { quantity: 6 }), line(5)];
  const plan = planFill(lines, rangeOf({ row: 0, col: 1 }, { row: 1, col: 1 }), rangeOf({ row: 0, col: 1 }, { row: 4, col: 1 }), priorities);
  assert.deepEqual(
    plan.updates.map((u) => [u.item.id, u.patch]),
    [
      [3, { quantity: 5 }],
      [5, { quantity: 5 }],
    ],
  );
  assert.equal(plan.creates.length, 0);
});

test('a view sorts numbers numerically, keeps blanks last and filters by what is shown', () => {
  const lines = [
    line(1, { quantity: 10, priority_id: 2 }),
    line(2, { quantity: 9, notes: 'Fragile' }),
    line(3, { quantity: 100 }),
  ];
  assert.deepEqual(arrangeView(lines, { sort: { field: 'quantity', direction: 'asc' }, filters: {} }, priorities), [2, 1, 3]);
  assert.deepEqual(arrangeView(lines, { sort: { field: 'quantity', direction: 'desc' }, filters: {} }, priorities), [3, 1, 2]);
  assert.deepEqual(arrangeView(lines, { sort: { field: 'priority_id', direction: 'desc' }, filters: {} }, priorities), [1, 2, 3]);
  assert.deepEqual(arrangeView(lines, { sort: null, filters: { notes: ' frag ' } }, priorities), [2]);
  assert.deepEqual(arrangeView(lines, { sort: null, filters: { priority_id: 'urg' } }, priorities), [1]);
});

test('an applied view keeps its order; lines added since are shown at the end', () => {
  const rows = [line(1), line(2), line(3), line(4)];
  assert.deepEqual(
    rowsInView(rows, [3, 1], new Set([1, 2, 3])).map((row) => row.id),
    [3, 1, 4],
  );
  assert.deepEqual(rowsInView(rows, null, null).map((row) => row.id), [1, 2, 3, 4]);
});

test('after a reload, edits are resent but a new line cut off in flight is not created twice', () => {
  const now = Date.parse('2026-12-14T12:00:00Z');
  const stored = {
    at: now - 1000,
    sending: [
      { kind: 'create', patch: { description: 'Gloves' } },
      { kind: 'update', itemId: 1, patch: { quantity: 2 }, expected: { quantity: 1 } },
    ],
    changes: [{ kind: 'delete', itemId: 2, version: 3 }, { kind: 'bogus' }, { kind: 'create', patch: { description: 'Tape' } }],
  };
  const restored = restorableChanges(stored, now);
  assert.equal(restored.unsureCreates, 1);
  assert.deepEqual(
    restored.changes.map((change) => change.kind),
    ['update', 'delete', 'create'],
  );
  assert.deepEqual(restorableChanges({ ...stored, at: now - QUEUE_TTL_MS - 1 }, now), { changes: [], unsureCreates: 0 });
  assert.deepEqual(restorableChanges('garbage', now), { changes: [], unsureCreates: 0 });
});

test('cell history reads who changed a cell and words it for people', () => {
  const [change] = mapLineCellChanges({
    data: [
      {
        item_id: 7,
        field: { value: 'quantity', label: 'Quantity' },
        actor: { id: 3, username: 'ben', display_name: 'Ben Ito' },
        changed_at: '2026-12-14T11:57:00Z',
        is_creation: false,
      },
      { item_id: 7, field: 'secret', actor: null, changed_at: '2026-12-14T11:57:00Z' },
    ],
  });
  const now = Date.parse('2026-12-14T12:00:00Z');
  assert.equal(describeChange(change, 1, now), 'Changed by Ben Ito · 3 min ago');
  assert.equal(describeChange(change, 3, now), 'Changed by You · 3 min ago');
  assert.equal(describeChange({ ...change, actor: null, is_creation: true }, 1, now), 'Added by an API client · 3 min ago');
  assert.equal(mapLineCellChanges({ data: [{}] }).length, 0);
});

test('the search finds lines by any word in them, and the missing view keeps lines without a value', () => {
  const lines = [
    line(1, { description: 'BNC cable 2 m', notes: 'blue' }),
    line(2, { description: 'Oscilloscope probe', purpose: '' }),
    line(3, { description: 'Power cable', purpose: undefined }),
  ];
  assert.deepEqual(arrangeView(lines, { sort: null, filters: {}, search: 'cable BLUE' }, priorities), [1]);
  assert.deepEqual(arrangeView(lines, { sort: null, filters: {}, search: '  ' }, priorities), [1, 2, 3]);
  assert.deepEqual(arrangeView(lines, { sort: null, filters: {}, missing: 'purpose' }, priorities), [2, 3]);
  assert.deepEqual(arrangeView(lines, { sort: null, filters: {}, search: 'cable', missing: 'purpose' }, priorities), [3]);
  assert.equal(isViewActive({ sort: null, filters: {}, search: ' ' }), false);
  assert.equal(isViewActive({ sort: null, filters: {}, missing: 'purpose' }), true);
});
