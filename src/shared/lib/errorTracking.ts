import type * as Sentry from '@sentry/react';
import { resolveErrorTrackingConfig, type ErrorTrackingEnvConfig } from '../config/env.ts';

/**
 * Error tracking with a self-hosted GlitchTip through the Sentry SDK (lab-mango
 * docs/proposals/error-tracking-glitchtip.md). Off unless `VITE_SENTRY_DSN` is set at build time.
 *
 * Window errors and unhandled rejections are captured by the SDK's global handlers; errors that an
 * `ErrorBoundary` catches are reported through `captureBoundaryError`, because React does not rethrow them.
 *
 * The SDK is loaded only when a DSN is set, in its own chunk, so it does not slow down the first page. Errors
 * that happen while it loads are kept and reported as soon as it is ready.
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

type Sdk = Pick<typeof Sentry, 'init' | 'withScope' | 'captureException'>;
type EarlyError = { error: unknown; boundary?: string };

const MAX_EARLY_ERRORS = 20;

let started = false;
let loading = false;
let sdk: Sdk | null = null;
let earlyErrors: EarlyError[] = [];

function keep(early: EarlyError): void {
  if (earlyErrors.length < MAX_EARLY_ERRORS) earlyErrors.push(early);
}
const onError = (event: ErrorEvent) => keep({ error: event.error ?? event.message });
const onRejection = (event: PromiseRejectionEvent) => keep({ error: event.reason });

function report(target: Sdk, { error, boundary }: EarlyError): void {
  target.withScope((scope) => {
    if (boundary) scope.setTag('error_boundary', boundary);
    target.captureException(error);
  });
}

/**
 * Whether a "file failed to load" message is about the SDK: its own chunk or the vendor chunk it imports. Safari
 * names no file, so there a failure while the SDK is loading counts as the SDK's.
 */
export function isErrorTrackingLoadFailure(message: string): boolean {
  return /errorTrackingSdk|vendor-errors/.test(message) || (loading && !/\.(js|css)\b/.test(message));
}

/** Resolves to whether error tracking is on. A failed download leaves it off; the app must not depend on it. */
export async function initErrorTracking(
  config: ErrorTrackingEnvConfig | null = resolveErrorTrackingConfig(),
  load: () => Promise<Sdk> = () => import('./errorTrackingSdk.ts'),
): Promise<boolean> {
  if (started || !config) return false;
  started = true;
  loading = true;
  globalThis.addEventListener?.('error', onError);
  globalThis.addEventListener?.('unhandledrejection', onRejection);
  try {
    const loaded = await load();
    loaded.init(errorTrackingOptions(config));
    sdk = loaded;
    earlyErrors.forEach((early) => report(loaded, early));
    return true;
  } catch {
    started = false;
    return false;
  } finally {
    loading = false;
    // From here the SDK's own global handlers listen.
    globalThis.removeEventListener?.('error', onError);
    globalThis.removeEventListener?.('unhandledrejection', onRejection);
    earlyErrors = [];
  }
}

/** Report an error an `ErrorBoundary` caught; a no-op when error tracking is off. */
export function captureBoundaryError(error: unknown, source?: string): void {
  if (!started) return;
  const early = { error, boundary: source ?? 'unknown' };
  if (sdk) report(sdk, early);
  else keep(early);
}

/** Test hook: forget a previous `initErrorTracking` call. */
export function resetErrorTrackingForTests(): void {
  started = false;
  loading = false;
  sdk = null;
  earlyErrors = [];
}
