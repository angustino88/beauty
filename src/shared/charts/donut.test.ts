import assert from 'node:assert/strict';
import test from 'node:test';
import { filterDonutSlices, getDonutGeometry, prepareDonutSlices } from './donut.ts';

const PALETTE = ['#111', '#222', '#333', '#444', '#555', '#666', '#777', '#888'];
const OTHER = '#999';

test('prepareDonutSlices keeps all slices when maxSlices is omitted', () => {
  const data = Array.from({ length: 15 }, (_, i) => ({
    key: `k-${i}`,
    label: `Item ${i + 1}`,
    value: i + 1,
  }));
  const result = prepareDonutSlices(data, { palette: PALETTE, otherColor: OTHER });
  assert.equal(result.pieSlices.length, 15);
  assert.equal(result.overflowSlices.length, 0);
  assert.equal(result.otherSlice, null);
  assert.equal(result.total, 120);
  assert.equal(result.totalCount, 15);
});

test('prepareDonutSlices does not collapse a single tail item (maxSlices + 1)', () => {
  const data = Array.from({ length: 8 }, (_, i) => ({
    key: `g-${i}`,
    label: `Group ${i + 1}`,
    value: 10 - i,
  }));
  const result = prepareDonutSlices(data, { palette: PALETTE, otherColor: OTHER, maxSlices: 7 });
  assert.equal(result.pieSlices.length, 8);
  assert.equal(result.overflowSlices.length, 0);
  assert.equal(result.otherSlice, null);
});

test('prepareDonutSlices collapses 105 groups into top 7 plus Other while preserving all overflow items', () => {
  const data = Array.from({ length: 105 }, (_, i) => ({
    key: `g-${i + 1}`,
    label: `Bench Group ${String(i + 1).padStart(3, '0')}`,
    value: 1,
  }));
  const result = prepareDonutSlices(data, {
    palette: PALETTE,
    otherColor: OTHER,
    maxSlices: 7,
    otherLabel: (count) => `Other (${count} groups)`,
  });

  assert.equal(result.pieSlices.length, 8);
  assert.equal(result.primarySlices.length, 7);
  assert.equal(result.overflowSlices.length, 98);
  assert.equal(result.total, 105);
  assert.equal(result.totalCount, 105);
  assert.deepEqual(result.otherSlice, {
    key: '__donut_other__',
    label: 'Other (98 groups)',
    value: 98,
    fill: OTHER,
    isOther: true,
  });
  assert.equal(result.overflowSlices[0]?.fill, OTHER);
});

test('prepareDonutSlices filters out zero, negative, and non-finite values', () => {
  const result = prepareDonutSlices(
    [
      { key: 'a', label: 'A', value: 5 },
      { key: 'b', label: 'B', value: 0 },
      { key: 'c', label: 'C', value: -2 },
      { key: 'd', label: 'D', value: Number.NaN },
    ],
    { palette: PALETTE, otherColor: OTHER },
  );
  assert.equal(result.pieSlices.length, 1);
  assert.equal(result.total, 5);
});

test('getDonutGeometry scales down padding so large slice counts never consume 360 degrees', () => {
  assert.deepEqual(getDonutGeometry(1), { paddingAngle: 0, cornerRadius: 0 });
  assert.deepEqual(getDonutGeometry(3), { paddingAngle: 2, cornerRadius: 6 });
  assert.deepEqual(getDonutGeometry(12), { paddingAngle: 2, cornerRadius: 6 });
  assert.deepEqual(getDonutGeometry(20), { paddingAngle: 1, cornerRadius: 3 });
  assert.deepEqual(getDonutGeometry(105), { paddingAngle: 0, cornerRadius: 0 });
  assert.deepEqual(getDonutGeometry(300), { paddingAngle: 0, cornerRadius: 0 });
});

test('filterDonutSlices matches case-insensitively with trimmed query', () => {
  const items = [
    { label: 'Bench Group 001' },
    { label: 'Bench Group 023' },
    { label: 'RF Chamber' },
  ];
  assert.deepEqual(filterDonutSlices(items, '  023 '), [{ label: 'Bench Group 023' }]);
  assert.deepEqual(filterDonutSlices(items, 'rf'), [{ label: 'RF Chamber' }]);
  assert.equal(filterDonutSlices(items, '').length, 3);
});
