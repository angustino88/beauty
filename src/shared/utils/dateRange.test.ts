import assert from 'node:assert/strict';
import test from 'node:test';
import { inDayRange, isRangeActive, pageOf, sortRows, toDayWindow } from './dateRange.ts';

test('inDayRange keeps days inside the range, ends included', () => {
  const range = { from: '2026-12-01', to: '2026-12-17' };
  assert.equal(inDayRange('2026-12-01', range), true);
  assert.equal(inDayRange('2026-12-17T23:59:00+07:00', range), true);
  assert.equal(inDayRange('2026-11-30', range), false);
  assert.equal(inDayRange('2026-12-18', range), false);
  assert.equal(inDayRange(null, range), false);
});

test('inDayRange takes open ends and an empty range', () => {
  assert.equal(inDayRange('2026-12-18', { from: '2026-12-01' }), true);
  assert.equal(inDayRange('2025-01-01', { to: '2026-12-17' }), true);
  assert.equal(inDayRange(null, {}), true);
  assert.equal(isRangeActive({}), false);
  assert.equal(isRangeActive({ to: '2026-12-17' }), true);
});

test('sortRows sorts both ways and keeps empty values last', () => {
  const rows = [{ v: 2 }, { v: null }, { v: 10 }, { v: 1 }];
  assert.deepEqual(sortRows(rows, (r) => r.v, 'ascend').map((r) => r.v), [1, 2, 10, null]);
  assert.deepEqual(sortRows(rows, (r) => r.v, 'descend').map((r) => r.v), [10, 2, 1, null]);
});

test('pageOf returns one page', () => {
  assert.deepEqual(pageOf([1, 2, 3, 4, 5], 2, 2), [3, 4]);
  assert.deepEqual(pageOf([1, 2, 3], 3, 2), []);
});

test('toDayWindow keeps the picked end day by sending the next day as the exclusive bound', () => {
  assert.deepEqual(toDayWindow({ from: '2026-12-02', to: '2026-12-08' }), { after: '2026-12-02', before: '2026-12-09' });
  assert.deepEqual(toDayWindow({ to: '2026-12-31' }), { after: undefined, before: '2027-01-01' });
  assert.deepEqual(toDayWindow({ to: '2028-02-28' }), { after: undefined, before: '2028-02-29' });
  assert.deepEqual(toDayWindow({ from: '2026-12-02' }), { after: '2026-12-02', before: undefined });
  assert.deepEqual(toDayWindow({}), { after: undefined, before: undefined });
});
