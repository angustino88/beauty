import test from 'node:test';
import assert from 'node:assert/strict';
import { createRetryKey, uploadRetryKey } from './retryKeys.ts';

test('createRetryKey reuses the key for the same content and makes a new one otherwise', () => {
  const retry = createRetryKey();
  const first = retry.keyFor('hello');
  assert.equal(retry.keyFor('hello'), first);
  const edited = retry.keyFor('hello again');
  assert.notEqual(edited, first);
  retry.clear();
  assert.notEqual(retry.keyFor('hello again'), edited);
});

test('uploadRetryKey keeps one key per file and place', () => {
  const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
  const key = uploadRetryKey(file, 'SUP-1');
  assert.equal(uploadRetryKey(file, 'SUP-1'), key);
  assert.notEqual(uploadRetryKey(file, 'SUP-2'), key);
  assert.notEqual(uploadRetryKey(new File(['x'], 'notes.txt'), 'SUP-1'), key);
});
