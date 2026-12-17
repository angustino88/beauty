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
  resetErrorTrackingForTests,
} from './errorTracking.ts';

const DSN = 'https://public@glitchtip.example.com/2';

test('error tracking is off without a valid DSN', () => {
  assert.equal(resolveErrorTrackingConfig({}), null);
  assert.equal(resolveErrorTrackingConfig({ VITE_SENTRY_DSN: 'not a url' }), null);
  assert.equal(resolveErrorTrackingConfig({ VITE_SENTRY_DSN: 'javascript:alert(1)' }), null);

  resetErrorTrackingForTests();
  let called = false;
  assert.equal(initErrorTracking(null, () => { called = true; }), false);
  assert.equal(called, false);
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

test('init runs once with the built options', () => {
  resetErrorTrackingForTests();
  const calls: BrowserOptions[] = [];
  const config = { dsn: DSN, environment: 'production', release: undefined };

  assert.equal(initErrorTracking(config, (options) => calls.push(options)), true);
  assert.equal(initErrorTracking(config, (options) => calls.push(options)), false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].dsn, DSN);
  resetErrorTrackingForTests();
});
