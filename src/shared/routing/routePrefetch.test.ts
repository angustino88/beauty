import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePrefetchPath,
  shouldPrefetchOnConnection,
} from './routePrefetch.ts';

test('shouldPrefetchOnConnection respects Save-Data and slow 2G connections', () => {
  assert.equal(shouldPrefetchOnConnection(undefined), true);
  assert.equal(shouldPrefetchOnConnection({ effectiveType: '4g', saveData: false }), true);
  assert.equal(shouldPrefetchOnConnection({ effectiveType: '4g', saveData: true }), false);
  assert.equal(shouldPrefetchOnConnection({ effectiveType: '2g' }), false);
  assert.equal(shouldPrefetchOnConnection({ effectiveType: 'slow-2g' }), false);
});

test('normalizePrefetchPath strips query strings, hashes, and trailing slashes', () => {
  assert.equal(normalizePrefetchPath('/dashboard/?tab=1#top'), '/dashboard');
  assert.equal(normalizePrefetchPath('/lab-equipment/computing/'), '/lab-equipment/computing');
  assert.equal(normalizePrefetchPath('/'), '/');
});
