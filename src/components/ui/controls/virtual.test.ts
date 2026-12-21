import test from 'node:test';
import assert from 'node:assert/strict';
import { VIRTUAL_ROWS, shouldVirtualize, virtualScroll } from './virtual.ts';

test('long tables render virtually unless they expand rows or replace the body', () => {
  assert.equal(shouldVirtualize({ rows: VIRTUAL_ROWS }), false);
  assert.equal(shouldVirtualize({ rows: VIRTUAL_ROWS + 1 }), true);
  assert.equal(shouldVirtualize({ rows: 1000, expandable: {} }), false);
  assert.equal(shouldVirtualize({ rows: 1000, customBody: {} }), false);
});

test('an explicit virtual prop wins', () => {
  assert.equal(shouldVirtualize({ rows: 10, virtual: true }), true);
  assert.equal(shouldVirtualize({ rows: 5000, virtual: false }), false);
});

test('virtual scroll sizes are numbers', () => {
  assert.deepEqual(virtualScroll({ y: 400, x: 900 }, [], 1000), { x: 900, y: 400 });
  assert.deepEqual(virtualScroll(undefined, [], 1000), { x: 1, y: 640 });
  assert.deepEqual(virtualScroll(undefined, [], 600), { x: 1, y: 420 });
  assert.deepEqual(virtualScroll({ x: 'max-content' }, [200, undefined, 100], 600), { x: 440, y: 420 });
});
