import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldUseViewTransition } from './viewTransition.ts';

test('shouldUseViewTransition requires browser support and honors prefers-reduced-motion', () => {
  const supported = { startViewTransition: (cb: () => void) => cb() };
  assert.equal(shouldUseViewTransition(supported, false), true);
  assert.equal(shouldUseViewTransition(supported, true), false);
  assert.equal(shouldUseViewTransition({}, false), false);
  assert.equal(shouldUseViewTransition(null, false), false);
});
