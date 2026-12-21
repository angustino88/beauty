import assert from 'node:assert/strict';
import test from 'node:test';
import { dayAfter, monthAfter } from './rangeBounds.ts';

test('dayAfter turns an included last day into the exclusive next day', () => {
  assert.equal(dayAfter('2026-01-31'), '2026-02-01');
  assert.equal(dayAfter('2026-01-15'), '2026-01-16');
  assert.equal(dayAfter('2026-12-31'), '2027-01-01');
  assert.equal(dayAfter('2028-02-28'), '2028-02-29');
  assert.equal(dayAfter('2027-02-28'), '2027-03-01');
});

test('monthAfter turns an included last month into the exclusive next month', () => {
  assert.equal(monthAfter('2026-03'), '2026-04');
  assert.equal(monthAfter('2026-12'), '2027-01');
});

test('dayAfter and monthAfter leave other input unchanged', () => {
  assert.equal(dayAfter(''), '');
  assert.equal(dayAfter('2026-01'), '2026-01');
  assert.equal(monthAfter('2026-01-31'), '2026-01-31');
});
