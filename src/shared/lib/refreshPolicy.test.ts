import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveFailedRefreshToken } from './refreshPolicy.ts';

test('resolveFailedRefreshToken rejects the same expired token and only preserves a newer concurrent token', () => {
  assert.equal(resolveFailedRefreshToken('expired-tok', 'expired-tok'), null);
  assert.equal(resolveFailedRefreshToken('expired-tok', null), null);
  assert.equal(resolveFailedRefreshToken(null, null), null);
  assert.equal(resolveFailedRefreshToken('expired-tok', 'fresh-tok'), 'fresh-tok');
  assert.equal(resolveFailedRefreshToken(null, 'fresh-tok'), 'fresh-tok');
});
