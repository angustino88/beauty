import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deviceSymbol } from './deviceKind.ts';

test('the symbol follows the kind, then the category, then falls back to a box', () => {
  assert.equal(deviceSymbol('ECU', 'sample'), 'ecu');
  assert.equal(deviceSymbol('Debugger', null), 'debugger');
  assert.equal(deviceSymbol('Bench power supply', 'power'), 'supply');
  assert.equal(deviceSymbol('Desktop PC', 'computing'), 'workstation');
  assert.equal(deviceSymbol('Prüfgerät', 'instrument'), 'instrument');
  assert.equal(deviceSymbol('Recur', null), 'other');
  assert.equal(deviceSymbol(undefined, null), 'other');
});
