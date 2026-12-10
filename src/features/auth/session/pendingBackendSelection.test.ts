import test from 'node:test';
import assert from 'node:assert/strict';

const mockStorage = new Map<string, string>();
(globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
  getItem: (key: string) => mockStorage.get(key) ?? null,
  setItem: (key: string, value: string) => { mockStorage.set(key, value); },
  removeItem: (key: string) => { mockStorage.delete(key); },
  clear: () => { mockStorage.clear(); },
  length: 0,
  key: () => null,
};

import {
  clearPendingSelection,
  getPendingSelection,
  hasPendingSelection,
  savePendingSelection,
  takePendingCredentials,
} from './pendingBackendSelection.ts';

const mappings = [
  { backendId: 'abc', name: 'Lab A', prefix: '/t/abc' },
  { backendId: 'def', name: 'Lab B', prefix: '/t/def' },
];

test('pending selection keeps the list and hands out the credentials once', () => {
  mockStorage.clear();
  assert.equal(getPendingSelection(), null);
  savePendingSelection(mappings, 'id-token', 'nonce-secret');
  assert.deepEqual(getPendingSelection(), { mappings, locked: false });
  assert.equal(mockStorage.get('lm:backend:pending-id-token'), 'id-token');
  assert.equal(mockStorage.get('lm:backend:pending-nonce-secret'), 'nonce-secret');

  assert.deepEqual(takePendingCredentials(), { idToken: 'id-token', nonceSecret: 'nonce-secret' });
  assert.equal(takePendingCredentials(), null);
  // The list stays, locked: the user must sign in with Microsoft again.
  assert.deepEqual(getPendingSelection(), { mappings, locked: true });
  assert.equal(hasPendingSelection(), true);

  clearPendingSelection();
  assert.equal(getPendingSelection(), null);
  assert.equal(mockStorage.size, 0);
});

test('stored mappings with unsafe prefixes are ignored', () => {
  mockStorage.clear();
  mockStorage.set('lm:backend:mappings', JSON.stringify([{ name: 'Evil', prefix: 'https://evil' }, { name: 'A', prefix: 't/a/' }]));
  assert.deepEqual(getPendingSelection(), { mappings: [{ backendId: 'a', name: 'A', prefix: '/t/a' }], locked: true });
  mockStorage.set('lm:backend:mappings', 'not json');
  assert.equal(getPendingSelection(), null);
});
