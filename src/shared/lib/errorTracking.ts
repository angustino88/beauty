import * as Sentry from '@sentry/react';
import { resolveErrorTrackingConfig, type ErrorTrackingEnvConfig } from '../config/env.ts';

/**
 * Error tracking with a self-hosted GlitchTip through the Sentry SDK (lab-mango
 * docs/proposals/error-tracking-glitchtip.md). Off unless `VITE_SENTRY_DSN` is set at build time.
 *
 * Window errors and unhandled rejections are captured by the SDK's global handlers; errors that an
 * `ErrorBoundary` catches are reported through `captureBoundaryError`, because React does not rethrow them.
 *
 * Nothing personal is sent: no user identity, cookies, request/response bodies or headers, console output or
 * session replay. Events keep the page URL, browser, stack trace and the click/navigation/request breadcrumbs.
 */
export function errorTrackingOptions(config: ErrorTrackingEnvConfig): Sentry.BrowserOptions {
  return {
    dsn: config.dsn,
    environment: config.environment,
    release: config.release,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: true,
    },
    integrations: (defaults) => defaults.filter((integration) => !DROPPED_INTEGRATIONS.has(integration.name)),
    maxBreadcrumbs: 50,
  };
}

/**
 * `Console` turns console output into breadcrumbs, and that can contain anything the app logs.
 * `BrowserSession` sends a session ping on every page load (release health), which is not needed for errors.
 */
export const DROPPED_INTEGRATIONS: ReadonlySet<string> = new Set(['Console', 'BrowserSession']);

let started = false;

export function initErrorTracking(
  config: ErrorTrackingEnvConfig | null = resolveErrorTrackingConfig(),
  init: (options: Sentry.BrowserOptions) => unknown = Sentry.init,
): boolean {
  if (started || !config) return false;
  init(errorTrackingOptions(config));
  started = true;
  return true;
}

/** Report an error an `ErrorBoundary` caught; a no-op when error tracking is off. */
export function captureBoundaryError(error: unknown, source?: string): void {
  if (!started) return;
  Sentry.withScope((scope) => {
    scope.setTag('error_boundary', source ?? 'unknown');
    Sentry.captureException(error);
  });
}

/** Test hook: forget a previous `initErrorTracking` call. */
export function resetErrorTrackingForTests(): void {
  started = false;
}
