import assert from 'node:assert/strict';
import test from 'node:test';
import { getDefaultIntegrations } from '@sentry/react';
import type { BrowserOptions } from '@sentry/react';
import { resolveErrorTrackingConfig } from '../config/env.ts';
import {
  DROPPED_INTEGRATIONS,
  captureBoundaryError,
  errorTrackingOptions,
  initErrorTracking,
  isErrorTrackingLoadFailure,
  resetErrorTrackingForTests,
} from './errorTracking.ts';

const DSN = 'https://public@glitchtip.example.com/2';

/** Stands in for the SDK: records what would be sent. */
function fakeSdk() {
  const calls: BrowserOptions[] = [];
  const sent: { error: unknown; tag?: string }[] = [];
  let tag: string | undefined;
  const sdk = {
    init: (options: BrowserOptions) => { calls.push(options); },
    withScope: (run: (scope: { setTag: (key: string, value: string) => void }) => void) => {
      tag = undefined;
      run({ setTag: (_key, value) => { tag = value; } });
    },
    captureException: (error: unknown) => { sent.push({ error, tag }); return ''; },
  };
  return { calls, sent, sdk: sdk as unknown as Awaited<ReturnType<NonNullable<Parameters<typeof initErrorTracking>[1]>>> };
}

test('error tracking is off without a valid DSN', async () => {
  assert.equal(resolveErrorTrackingConfig({}), null);
  assert.equal(resolveErrorTrackingConfig({ VITE_SENTRY_DSN: 'not a url' }), null);
  assert.equal(resolveErrorTrackingConfig({ VITE_SENTRY_DSN: 'javascript:alert(1)' }), null);

  resetErrorTrackingForTests();
  let loaded = false;
  assert.equal(await initErrorTracking(null, async () => { loaded = true; return fakeSdk().sdk; }), false);
  assert.equal(loaded, false);
  captureBoundaryError(new Error('ignored while off'));
});

test('config reads environment and release, with production as the default environment', () => {
  assert.deepEqual(resolveErrorTrackingConfig({ VITE_SENTRY_DSN: DSN }), {
    dsn: DSN,
    environment: 'production',
    release: undefined,
  });
  assert.deepEqual(
    resolveErrorTrackingConfig({ VITE_SENTRY_DSN: DSN, VITE_SENTRY_ENVIRONMENT: 'staging', VITE_SENTRY_RELEASE: 'abc1234' }),
    { dsn: DSN, environment: 'staging', release: 'abc1234' },
  );
});

test('options collect no personal data and drop console and session integrations', () => {
  const options = errorTrackingOptions({ dsn: DSN, environment: 'production', release: 'abc1234' });

  assert.deepEqual(options.dataCollection, {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: true,
  });
  assert.equal(options.tracesSampleRate, undefined);
  assert.equal(options.replaysSessionSampleRate, undefined);

  const pick = options.integrations as (defaults: ReturnType<typeof getDefaultIntegrations>) => { name: string }[];
  const names = pick(getDefaultIntegrations({})).map((integration) => integration.name);
  for (const dropped of DROPPED_INTEGRATIONS) assert.ok(!names.includes(dropped), dropped);
  assert.ok(names.includes('GlobalHandlers'));
  assert.ok(names.includes('Breadcrumbs'));
});

const config = { dsn: DSN, environment: 'production', release: undefined };

test('init runs once with the built options', async () => {
  resetErrorTrackingForTests();
  const { calls, sdk } = fakeSdk();

  assert.equal(await initErrorTracking(config, async () => sdk), true);
  assert.equal(await initErrorTracking(config, async () => sdk), false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].dsn, DSN);
  resetErrorTrackingForTests();
});

test('errors caught while the SDK loads are reported once it is ready', async () => {
  resetErrorTrackingForTests();
  const { sent, sdk } = fakeSdk();
  const early = new Error('during start-up');
  const later = new Error('later');

  const ready = initErrorTracking(config, async () => sdk);
  captureBoundaryError(early, 'Root');
  assert.deepEqual(sent, []);
  await ready;
  captureBoundaryError(later);

  assert.deepEqual(sent, [{ error: early, tag: 'Root' }, { error: later, tag: 'unknown' }]);
  resetErrorTrackingForTests();
});

test('window errors are kept only while the SDK loads', async () => {
  resetErrorTrackingForTests();
  const { sent, sdk } = fakeSdk();
  const listeners = new Map<string, (event: unknown) => void>();
  const target = globalThis as unknown as Record<string, unknown>;
  const before = [target.addEventListener, target.removeEventListener];
  target.addEventListener = (type: string, run: (event: unknown) => void) => listeners.set(type, run);
  target.removeEventListener = (type: string) => listeners.delete(type);
  try {
    const ready = initErrorTracking(config, async () => sdk);
    listeners.get('error')?.({ error: 'broken' });
    listeners.get('unhandledrejection')?.({ reason: 'rejected' });
    await ready;
    assert.deepEqual(sent.map((item) => item.error), ['broken', 'rejected']);
    assert.equal(listeners.size, 0);
  } finally {
    [target.addEventListener, target.removeEventListener] = before;
    resetErrorTrackingForTests();
  }
});

test('a failed download leaves error tracking off', async () => {
  resetErrorTrackingForTests();
  assert.equal(await initErrorTracking(config, () => Promise.reject(new Error('blocked'))), false);
  captureBoundaryError(new Error('ignored'));
});

test('only a failure to load the SDK itself is ignored, not a missing page file', async () => {
  resetErrorTrackingForTests();
  const chrome = (file: string) => `Failed to fetch dynamically imported module: https://lab.example.com/assets/${file}`;
  const safari = 'Importing a module script failed.';

  assert.equal(isErrorTrackingLoadFailure(chrome('errorTrackingSdk-Dsg1A4QD.js')), true);
  assert.equal(isErrorTrackingLoadFailure(chrome('vendor-errors-B1.js')), true);
  assert.equal(isErrorTrackingLoadFailure(chrome('Dashboard-A1.js')), false);
  assert.equal(isErrorTrackingLoadFailure(safari), false);

  let fail: (reason: Error) => void = () => undefined;
  const ready = initErrorTracking(config, () => new Promise((_resolve, reject) => { fail = reject; }));
  assert.equal(isErrorTrackingLoadFailure(safari), true);
  assert.equal(isErrorTrackingLoadFailure(chrome('Dashboard-A1.js')), false);
  fail(new Error('blocked'));
  await ready;
  assert.equal(isErrorTrackingLoadFailure(safari), false);
});
