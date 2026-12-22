import assert from 'node:assert/strict';
import test from 'node:test';
import { tourKeyAction, wrapFocusIndex } from './keys.ts';

test('arrows and Escape drive the tour', () => {
  assert.equal(tourKeyAction({ key: 'ArrowRight' }, false), 'next');
  assert.equal(tourKeyAction({ key: 'ArrowLeft' }, false), 'back');
  assert.equal(tourKeyAction({ key: 'Escape' }, true), 'close');
  assert.equal(tourKeyAction({ key: 'Tab', shiftKey: true }, false), 'trap');
});

test('browser shortcuts, held keys and typing are left alone', () => {
  assert.equal(tourKeyAction({ key: 'ArrowLeft', altKey: true }, false), null);
  assert.equal(tourKeyAction({ key: 'ArrowRight', metaKey: true }, false), null);
  assert.equal(tourKeyAction({ key: 'ArrowRight', repeat: true }, false), null);
  assert.equal(tourKeyAction({ key: 'ArrowRight' }, true), null);
});

test('Tab stays inside the dialog', () => {
  assert.equal(wrapFocusIndex(2, 3, false), 0);
  assert.equal(wrapFocusIndex(0, 3, true), 2);
  assert.equal(wrapFocusIndex(-1, 3, false), 0);
  assert.equal(wrapFocusIndex(-1, 3, true), 2);
});
