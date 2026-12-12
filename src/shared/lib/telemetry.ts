import { resolveTelemetryEndpoint } from '../config/env.ts';

export type TelemetryEventKind =
  | 'react_error_boundary'
  | 'window_error'
  | 'unhandled_rejection'
  | 'chunk_preload_error'
  | 'webgl_context_lost'
  | 'web_vital';

export interface TelemetryEvent {
  kind: TelemetryEventKind;
  message: string;
  timestamp: string;
  path: string;
  source?: string;
  stack?: string;
  metric?: {
    name: string;
    value: number;
    unit?: string;
  };
}

export type TelemetrySink = (event: TelemetryEvent) => void;

let customSink: TelemetrySink | null = null;
let listenersInstalled = false;

/** Allows tests or app integrations to intercept structured client telemetry events. */
export function setTelemetrySink(sink: TelemetrySink | null): void {
  customSink = sink;
}

function currentPath(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.pathname}${window.location.search}`;
}

export function normalizeErrorInfo(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      message: error.message || error.name || 'Unknown error',
      stack: error.stack ? error.stack.slice(0, 2000) : undefined,
    };
  }
  if (typeof error === 'string') {
    return { message: error.slice(0, 500) };
  }
  return { message: 'Unknown client error' };
}

function dispatchBeacon(event: TelemetryEvent): void {
  const endpoint = resolveTelemetryEndpoint();
  if (!endpoint || typeof navigator === 'undefined') return;
  try {
    const body = JSON.stringify(event);
    if (typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }));
    } else if (typeof fetch === 'function') {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    // Telemetry must never disrupt application flows.
  }
}

export function reportClientError(
  kind: Exclude<TelemetryEventKind, 'web_vital'>,
  error: unknown,
  source?: string,
): TelemetryEvent {
  const info = normalizeErrorInfo(error);
  const event: TelemetryEvent = {
    kind,
    message: info.message,
    stack: info.stack,
    source,
    path: currentPath(),
    timestamp: new Date().toISOString(),
  };

  if (customSink) {
    customSink(event);
  } else {
    dispatchBeacon(event);
  }

  return event;
}

export function reportWebVital(name: string, value: number, unit = 'ms'): TelemetryEvent {
  const event: TelemetryEvent = {
    kind: 'web_vital',
    message: `${name}: ${Math.round(value)}${unit}`,
    path: currentPath(),
    timestamp: new Date().toISOString(),
    metric: { name, value: Math.round(value * 100) / 100, unit },
  };

  if (customSink) {
    customSink(event);
  } else {
    dispatchBeacon(event);
  }

  return event;
}

/**
 * Installs one-time global error, rejection, and Core Web Vitals observers.
 * Safe no-op when no `VITE_TELEMETRY_ENDPOINT` or custom sink is registered.
 */
export function installClientTelemetry(): void {
  if (listenersInstalled || typeof window === 'undefined') return;
  listenersInstalled = true;

  window.addEventListener('error', (event) => {
    reportClientError('window_error', event.error ?? event.message, event.filename || undefined);
  });

  window.addEventListener('unhandledrejection', (event) => {
    reportClientError('unhandled_rejection', event.reason);
  });

  if (typeof PerformanceObserver === 'undefined') return;

  try {
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) reportWebVital('LCP', last.startTime, 'ms');
    });
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {
    // Entry type unsupported in this browser.
  }

  try {
    let clsValue = 0;
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { value?: number; hadRecentInput?: boolean }>) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') {
          clsValue += entry.value;
        }
      }
      if (clsValue > 0) reportWebVital('CLS', clsValue, '');
    });
    clsObserver.observe({ type: 'layout-shift', buffered: true });
  } catch {
    // Entry type unsupported in this browser.
  }
}
