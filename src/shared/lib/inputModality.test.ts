import assert from 'node:assert/strict';
import test from 'node:test';
import { modalityForKey } from './inputModality.ts';

test('navigation keys switch to keyboard', () => {
  assert.equal(modalityForKey('Tab', false), 'keyboard');
  assert.equal(modalityForKey('ArrowDown', false), 'keyboard');
  assert.equal(modalityForKey('Enter', false), 'keyboard');
});

test('typing and shortcuts leave the modality alone', () => {
  assert.equal(modalityForKey('a', false), null);
  assert.equal(modalityForKey('Tab', true), null);
  assert.equal(modalityForKey('Shift', false), null);
});
