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
  getAvailableBackends,
  getPreferredBackendPrefix,
  getSelectedBackend,
  isSafePrefix,
  joinUrl,
  orderChoices,
  pingBackend,
  parseRoute,
  parseRouteList,
  preselectedChoice,
  readConfig,
  resolveApiMode,
  resolveBackendForIdToken,
  resolveUserRoute,
  setAvailableBackends,
  setPreferredBackendPrefix,
  setSelectedBackend,
  signalBars,
} from './backendTarget.ts';

test('mode switch defaults to direct', () => {
  assert.equal(resolveApiMode(undefined), 'direct');
  assert.equal(resolveApiMode('ROUTER '), 'router');
  assert.equal(resolveApiMode('anything'), 'direct');
  assert.deepEqual(readConfig({ VITE_API_URL: 'http://api:8000/' }, 'https://app'), {
    mode: 'direct', apiUrl: 'http://api:8000', routerUrl: 'https://app',
  });
  assert.equal(readConfig({ VITE_API_MODE: 'router', VITE_ROUTER_URL: 'https://router' }).routerUrl, 'https://router');
  // Empty URLs: same origin (the frontend's nginx proxies the API).
  assert.deepEqual(readConfig({ VITE_API_MODE: 'router' }, 'https://labmango.example'), {
    mode: 'router', apiUrl: 'https://labmango.example', routerUrl: 'https://labmango.example',
  });
});

test('base URL follows the mode and the selected backend', () => {
  const direct = { mode: 'direct' as const, apiUrl: 'http://api:8000', routerUrl: '' };
  const router = { mode: 'router' as const, apiUrl: '', routerUrl: 'https://router.example' };
  const selected = { backendId: 'workspace_a', name: 'Lab A', prefix: '/t/abc123' };
  assert.equal(apiBaseUrlFor(direct, selected), 'http://api:8000');
  assert.equal(apiBaseUrlFor(router, selected), 'https://router.example/t/abc123');
  assert.equal(apiBaseUrlFor(router, null), 'https://router.example');
  assert.equal(joinUrl('https://router.example/t/abc123', '/media/x.png'), 'https://router.example/t/abc123/media/x.png');
  assert.equal(joinUrl('http://api/', 'api/x'), 'http://api/api/x');
});

test('only /t/<prefix_key> prefixes are accepted', () => {
  assert.equal(isSafePrefix('/t/abc_1-2'), true);
  assert.equal(isSafePrefix('https://evil.example'), false);
  assert.equal(isSafePrefix('/t/../admin'), false);
  assert.equal(isSafePrefix('/t/a/b'), false);
});

test('router answers are validated', () => {
  assert.deepEqual(parseRoute({ backend_id: 'workspace_a', name: 'Lab A', prefix: '/t/a' }), {
    backendId: 'workspace_a', name: 'Lab A', prefix: '/t/a',
  });
  assert.equal(parseRoute({ prefix: '//evil' }), null);
  assert.equal(parseRoute('nope'), null);
});

test('selection is persisted and cleared', () => {
  store.clear();
  setSelectedBackend({ backendId: 'workspace_a', name: 'Lab A', prefix: '/t/abc' });
  assert.deepEqual(getSelectedBackend(), { backendId: 'workspace_a', name: 'Lab A', prefix: '/t/abc' });
  store.set('labmango.routedBackend', JSON.stringify({ prefix: 'https://evil' }));
  assert.equal(getSelectedBackend(), null);
  clearSelectedBackend();
  assert.equal(getSelectedBackend(), null);
});

function fakeFetch(status: number, body: unknown, seen: { url?: string; init?: RequestInit } = {}) {
  return async (url: string, init?: RequestInit) => {
    seen.url = url;
    seen.init = init;
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
}

test('router lookup posts the ID token and maps errors', async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const ok = await resolveBackendForIdToken('tok', {
    routerUrl: 'https://router/',
    fetchImpl: fakeFetch(200, { data: { backend_id: 'workspace_a', name: 'Lab A', prefix: '/t/abc' } }, seen),
  });
  assert.deepEqual(ok, { backendId: 'workspace_a', name: 'Lab A', prefix: '/t/abc' });
  assert.equal(seen.url, 'https://router/routing/resolve/user');
  assert.equal(seen.init?.method, 'POST');
  assert.equal(seen.init?.body, JSON.stringify({ id_token: 'tok' }));

  const error = (code: string) => ({ error: { code, message: 'm', details: [], request_id: 'r' } });
  for (const [status, code] of [[404, 'not_routed'], [409, 'ambiguous_route'], [400, 'invalid_token'], [502, 'internal_error']] as const) {
    await assert.rejects(
      resolveBackendForIdToken('tok', { routerUrl: 'https://router', fetchImpl: fakeFetch(status, error(code)) }),
      (e: unknown) => e instanceof BackendRoutingError && e.status === status && e.code === code,
    );
  }
  await assert.rejects(
    resolveBackendForIdToken('tok', {
      routerUrl: 'https://router',
      fetchImpl: async () => { throw new TypeError('network'); },
    }),
    /unreachable/,
  );
});

const LAB_A = { backendId: 'workspace_a', name: 'Lab A', prefix: '/t/aaa' };
const LAB_B = { backendId: 'workspace_b', name: 'Lab B', prefix: '/t/bbb' };
const wire = (b: typeof LAB_A) => ({ backend_id: b.backendId, name: b.name, prefix: b.prefix });
const conflict = { error: { code: 'ambiguous_route', message: 'm', details: [], request_id: 'r' } };

/** Answers by path; records the paths called. */
function routerFetch(answers: Record<string, [number, unknown]>, calls: string[] = []) {
  return async (url: string) => {
    const path = new URL(url).pathname;
    calls.push(path);
    const [status, body] = answers[path] ?? [404, { error: { code: 'not_found' } }];
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
}

test('choice lists keep only safe, distinct routes', () => {
  assert.deepEqual(parseRouteList([wire(LAB_A), { prefix: 'https://evil' }, wire(LAB_A), wire(LAB_B)]), [LAB_A, LAB_B]);
  assert.deepEqual(parseRouteList({ not: 'a list' }), []);
});

test('a single backend signs in directly, without asking for choices', async () => {
  const calls: string[] = [];
  const route = await resolveUserRoute('tok', {
    routerUrl: 'https://router',
    fetchImpl: routerFetch({ '/routing/resolve/user': [200, { data: wire(LAB_A) }] }, calls),
  });
  assert.deepEqual(route, { kind: 'routed', backend: LAB_A });
  assert.deepEqual(calls, ['/routing/resolve/user']);
});

test('a user in several labs gets the choices when the Router offers them', async () => {
  const calls: string[] = [];
  const route = await resolveUserRoute('tok', {
    routerUrl: 'https://router',
    fetchImpl: routerFetch(
      {
        '/routing/resolve/user': [409, conflict],
        '/routing/resolve/user/choices': [200, { data: [wire(LAB_A), wire(LAB_B)] }],
      },
      calls,
    ),
  });
  assert.deepEqual(route, { kind: 'choose', choices: [LAB_A, LAB_B] });
  assert.deepEqual(calls, ['/routing/resolve/user', '/routing/resolve/user/choices']);
});

test('without choices (disabled, older Router, one left) the original answer stands', async () => {
  // Choosing disabled: the Router answers 409 again.
  const answers: [number, unknown][] = [[409, conflict], [404, { error: { code: 'not_found' } }], [200, { data: [] }]];
  for (const choices of answers) {
    await assert.rejects(
      resolveUserRoute('tok', {
        routerUrl: 'https://router',
        fetchImpl: routerFetch({ '/routing/resolve/user': [409, conflict], '/routing/resolve/user/choices': choices }),
      }),
      (e: unknown) => e instanceof BackendRoutingError && e.code === 'ambiguous_route' && /more than one workspace/.test(e.message),
    );
  }
  // The conflict was fixed between the two calls: one lab left, sign in there.
  const route = await resolveUserRoute('tok', {
    routerUrl: 'https://router',
    fetchImpl: routerFetch({
      '/routing/resolve/user': [409, conflict],
      '/routing/resolve/user/choices': [200, { data: [wire(LAB_B)] }],
    }),
  });
  assert.deepEqual(route, { kind: 'routed', backend: LAB_B });
  // Other errors are not retried as choices.
  const calls: string[] = [];
  await assert.rejects(
    resolveUserRoute('tok', {
      routerUrl: 'https://router',
      fetchImpl: routerFetch({ '/routing/resolve/user': [404, { error: { code: 'not_routed' } }] }, calls),
    }),
    (e: unknown) => e instanceof BackendRoutingError && e.code === 'not_routed',
  );
  assert.deepEqual(calls, ['/routing/resolve/user']);
});

test('the last choice is preselected only while it is still offered, and survives sign-out', () => {
  store.clear();
  assert.equal(preselectedChoice([LAB_A, LAB_B], getPreferredBackendPrefix()), null);
  setPreferredBackendPrefix(LAB_B.prefix);
  setPreferredBackendPrefix('https://evil');
  assert.equal(getPreferredBackendPrefix(), LAB_B.prefix);
  assert.deepEqual(preselectedChoice([LAB_A, LAB_B], getPreferredBackendPrefix()), LAB_B);
  assert.equal(preselectedChoice([LAB_A], getPreferredBackendPrefix()), null);

  setSelectedBackend(LAB_B);
  setAvailableBackends([LAB_A, LAB_B]);
  assert.deepEqual(getAvailableBackends(), [LAB_A, LAB_B]);
  clearSelectedBackend();
  assert.deepEqual(getAvailableBackends(), []);
  assert.equal(getPreferredBackendPrefix(), LAB_B.prefix);
});

test('a workspace ping keeps the faster of two answers and hits /t/<prefix>/health/ready without credentials', async () => {
  const seen: { url: string; init?: RequestInit }[] = [];
  let clock = 0;
  const durations = [120, 35];
  const status = await pingBackend(LAB_A, {
    routerUrl: 'https://router/',
    now: () => clock,
    fetchImpl: async (url, init) => {
      seen.push({ url, init });
      clock += durations.shift() ?? 0;
      return new Response('OK', { status: 200 });
    },
  });
  assert.deepEqual(status, { state: 'online', latencyMs: 35 });
  assert.equal(seen.length, 2);
  assert.equal(seen[0].url, 'https://router/t/aaa/health/ready');
  assert.equal(seen[0].init?.credentials, 'omit');
  assert.equal(seen[0].init?.cache, 'no-store');
});

test('a workspace that errors, answers non-2xx or times out is offline', async () => {
  const opts = { routerUrl: 'https://router' };
  assert.deepEqual(await pingBackend(LAB_A, { ...opts, fetchImpl: async () => new Response('', { status: 502 }) }), { state: 'offline' });
  assert.deepEqual(await pingBackend(LAB_A, { ...opts, fetchImpl: async () => { throw new TypeError('down'); } }), { state: 'offline' });
  const hanging = (_url: string, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
  assert.deepEqual(await pingBackend(LAB_A, { ...opts, timeoutMs: 10, fetchImpl: hanging }), { state: 'offline' });
});

test('signal bars follow latency, and the last-used workspace is listed first', () => {
  assert.deepEqual(
    [20, 150, 300, 900].map((latencyMs) => signalBars({ state: 'online', latencyMs })),
    [4, 3, 2, 1],
  );
  assert.equal(signalBars({ state: 'offline' }), 0);
  assert.equal(signalBars({ state: 'checking' }), 0);
  const LAB_C = { backendId: 'workspace_c', name: 'Lab C', prefix: '/t/ccc' };
  assert.deepEqual(orderChoices([LAB_A, LAB_B, LAB_C], LAB_C.prefix), [LAB_C, LAB_A, LAB_B]);
  assert.deepEqual(orderChoices([LAB_A, LAB_B], null), [LAB_A, LAB_B]);
});
