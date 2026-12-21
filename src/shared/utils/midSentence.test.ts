import assert from 'node:assert/strict';
import test from 'node:test';
import { midSentence } from './midSentence.ts';

test('midSentence lowers the first word of a sentence-case label', () => {
  assert.equal(midSentence('Serial number'), 'serial number');
  assert.equal(midSentence('Name'), 'name');
});

test('midSentence keeps acronyms as they are', () => {
  assert.equal(midSentence('IP address'), 'IP address');
  assert.equal(midSentence('SKU'), 'SKU');
  assert.equal(midSentence('A'), 'a');
});
