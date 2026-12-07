import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => { store.set(key, value); },
  removeItem: (key: string) => { store.delete(key); },
  clear: () => { store.clear(); },
  length: 0,
  key: () => null,
};

import {
  apiBaseUrlFor,
  BackendRoutingError,
  clearSelectedBackend,
  getSelectedBackend,
  isSafePrefix,
  isTruthyFlag,
  joinUrl,
  normalizeBackendPrefix,
  parseMappings,
  readConfig,
  resetSelectedBackendCache,
  resolveApiMode,
  resolveBackendsForIdToken,
  setSelectedBackend,
} from './backendTarget.ts';

test('mode switch defaults to direct', () => {
  assert.equal(resolveApiMode(undefined), 'direct');
  assert.equal(resolveApiMode('ROUTER '), 'router');
  assert.equal(resolveApiMode('anything'), 'direct');
  assert.deepEqual(readConfig({ VITE_API_URL: 'http://api:8000/' }, 'https://app'), {
    mode: 'direct', apiUrl: 'http://api:8000', routerUrl: 'http://api:8000',
  });
  assert.equal(readConfig({ VITE_API_MODE: 'router', VITE_ROUTER_URL: 'https://router' }).routerUrl, 'https://router');
  // Empty URLs: same origin (the frontend's nginx proxies the API).
  assert.deepEqual(readConfig({ VITE_API_MODE: 'router' }, 'https://labmango.example'), {
    mode: 'router', apiUrl: 'https://labmango.example', routerUrl: 'https://labmango.example',
  });
});

test('the dynamic routing feature flag also turns router mode on', () => {
  for (const v of ['1', 'true', 'YES', ' on ', true]) assert.equal(isTruthyFlag(v), true);
  for (const v of ['0', 'false', '', 'off', undefined]) assert.equal(isTruthyFlag(v), false);
  assert.deepEqual(readConfig({ VITE_FEATURE_DYNAMIC_BACKEND_ROUTING: 'true', VITE_API_URL: 'https://gw/' }, 'https://app'), {
    mode: 'router', apiUrl: 'https://gw', routerUrl: 'https://gw',
  });
  // Old name still read.
  assert.equal(readConfig({ VITE_DYNAMIC_BACKEND_ROUTING: 'on' }, 'https://app').mode, 'router');
  assert.equal(readConfig({ VITE_FEATURE_DYNAMIC_BACKEND_ROUTING: 'false' }, 'https://app').mode, 'direct');
  // VITE_ROUTER_URL wins over VITE_API_URL.
  assert.equal(
    readConfig({ VITE_API_MODE: 'router', VITE_API_URL: 'https://gw', VITE_ROUTER_URL: 'https://router' }).routerUrl,
    'https://router',
  );
});

test('base URL follows the mode and the selected backend', () => {
  const direct = { mode: 'direct' as const, apiUrl: 'http://api:8000', routerUrl: '' };
  const router = { mode: 'router' as const, apiUrl: '', routerUrl: 'https://router.example' };
  const selected = { backendId: 'abc123', name: 'Lab A', prefix: '/t/abc123' };
  assert.equal(apiBaseUrlFor(direct, selected), 'http://api:8000');
  assert.equal(apiBaseUrlFor(router, selected), 'https://router.example/t/abc123');
  assert.equal(apiBaseUrlFor(router, null), 'https://router.example');
  assert.equal(joinUrl('https://router.example/t/abc123', '/media/x.png'), 'https://router.example/t/abc123/media/x.png');
  assert.equal(
    joinUrl('https://router.example/t/42', '/api/labs/benches/?page=2'),
    'https://router.example/t/42/api/labs/benches/?page=2',
  );
  assert.equal(joinUrl('http://api/', 'api/x'), 'http://api/api/x');
});

test('only /t/<prefix_key> prefixes are accepted', () => {
  assert.equal(isSafePrefix('/t/abc_1-2'), true);
  assert.equal(isSafePrefix('https://evil.example'), false);
  assert.equal(isSafePrefix('/t/../admin'), false);
  assert.equal(isSafePrefix('/t/a/b'), false);
  assert.equal(normalizeBackendPrefix('t/42/'), '/t/42');
  assert.equal(normalizeBackendPrefix(' /t/42 '), '/t/42');
  assert.equal(normalizeBackendPrefix('//t/42//'), '/t/42');
  assert.equal(normalizeBackendPrefix('/t/42/api'), null);
  assert.equal(normalizeBackendPrefix('https://evil/t/42'), null);
  assert.equal(normalizeBackendPrefix(42), null);
});

test('resolver mappings are validated', () => {
  assert.deepEqual(
    parseMappings({
      mappings: [
        { backend_name: 'Lab A', prefix: '/t/abc' },
        { backend_name: 'Lab A again', prefix: 't/abc/' },
        { backend_name: '  ', prefix: '/t/xyz' },
        { backend_name: 'Evil', prefix: '//evil.example' },
        null,
      ],
    }),
    [
      { backendId: 'abc', name: 'Lab A', prefix: '/t/abc' },
      { backendId: 'xyz', name: 'xyz', prefix: '/t/xyz' },
    ],
  );
  assert.deepEqual(parseMappings({ mappings: 'nope' }), []);
  assert.deepEqual(parseMappings(null), []);
});

test('selection is persisted, kept per tab and cleared', () => {
  store.clear();
  resetSelectedBackendCache();
  setSelectedBackend({ backendId: 'abc', name: 'Lab A', prefix: 't/abc/' });
  assert.deepEqual(getSelectedBackend(), { backendId: 'abc', name: 'Lab A', prefix: '/t/abc' });
  assert.deepEqual(JSON.parse(store.get('labmango.routedBackend')!), { backendId: 'abc', name: 'Lab A', prefix: '/t/abc' });

  // Another tab signs in elsewhere: this tab keeps its backend until it reloads.
  store.set('labmango.routedBackend', JSON.stringify({ backendId: 'other', name: 'B', prefix: '/t/other' }));
  assert.equal(getSelectedBackend()?.prefix, '/t/abc');
  resetSelectedBackendCache();
  assert.equal(getSelectedBackend()?.prefix, '/t/other');

  clearSelectedBackend();
  store.set('labmango.routedBackend', JSON.stringify({ prefix: 'https://evil' }));
  assert.equal(getSelectedBackend(), null);
  clearSelectedBackend();
  assert.equal(getSelectedBackend(), null);
  assert.throws(() => setSelectedBackend({ backendId: 'x', name: 'x', prefix: 'https://evil' }), BackendRoutingError);
});

function fakeFetch(status: number, body: unknown, seen: { url?: string; init?: RequestInit } = {}) {
  return async (url: string, init?: RequestInit) => {
    seen.url = url;
    seen.init = init;
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
}

test('resolver lookup posts the ID token without a prefix', async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const ok = await resolveBackendsForIdToken('tok', {
    routerUrl: 'https://gw/',
    fetchImpl: fakeFetch(200, {
      mappings: [{ backend_name: 'Lab A', prefix: '/t/abc' }, { backend_name: 'Lab B', prefix: '/t/def' }],
    }, seen),
  });
  assert.deepEqual(ok, [
    { backendId: 'abc', name: 'Lab A', prefix: '/t/abc' },
    { backendId: 'def', name: 'Lab B', prefix: '/t/def' },
  ]);
  assert.equal(seen.url, 'https://gw/routing/auth/backend-info/by-id-token/');
  assert.equal(seen.init?.method, 'POST');
  assert.equal(seen.init?.body, JSON.stringify({ id_token: 'tok' }));
});

test('resolver errors are mapped to messages for the user', async () => {
  const lookup = (status: number, body: unknown) =>
    resolveBackendsForIdToken('tok', { routerUrl: 'https://gw', fetchImpl: fakeFetch(status, body) });
  const rejectsWith = (code: string, message: RegExp, status: number | null) => (e: unknown) =>
    e instanceof BackendRoutingError && e.code === code && message.test(e.message) && e.status === status;

  await assert.rejects(
    lookup(404, { detail: 'No backend access found for this user.' }),
    rejectsWith('no_backend', /do not have access to any LabMango backend/, 404),
  );
  await assert.rejects(lookup(200, { mappings: [] }), rejectsWith('no_backend', /any LabMango backend/, 200));
  await assert.rejects(
    lookup(200, { mappings: [{ backend_name: 'x', prefix: 'https://evil' }] }),
    rejectsWith('no_backend', /any LabMango backend/, 200),
  );
  await assert.rejects(
    lookup(400, { detail: 'Microsoft Token is invalid or expired' }),
    rejectsWith('invalid_token', /could not be verified/, 400),
  );
  await assert.rejects(lookup(500, { detail: 'boom' }), rejectsWith('lookup_failed', /Could not find your backend/, 500));
  await assert.rejects(
    resolveBackendsForIdToken('tok', { routerUrl: 'https://gw', fetchImpl: async () => { throw new TypeError('network'); } }),
    rejectsWith('unreachable', /unreachable/, null),
  );
});
