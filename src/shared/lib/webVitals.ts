export interface LoafScriptAttribution {
  sourceURL: string;
  invoker: string;
  duration: number;
}

export interface LoafSample {
  duration: number;
  blockingDuration: number;
  path: string;
  timestamp: string;
  scripts: LoafScriptAttribution[];
}

export interface PerfSnapshot {
  lcpMs: number | null;
  cls: number;
  inpMs: number | null;
  loafCount: number;
  recentLoafs: LoafSample[];
}

interface RawLoafScript {
  sourceURL?: string;
  invoker?: string;
  duration?: number;
}

export interface RawLoafEntry {
  duration: number;
  blockingDuration?: number;
  scripts?: RawLoafScript[];
}

const MAX_STORED_LOAFS = 15;
const LOAF_THRESHOLD_MS = 50;

/** Pure helper: extracts actionable script attribution from a Long Animation Frame entry. */
export function summarizeLoafEntry(entry: RawLoafEntry, path: string): LoafSample | null {
  if (!Number.isFinite(entry.duration) || entry.duration < LOAF_THRESHOLD_MS) {
    return null;
  }
  const scripts = (entry.scripts ?? [])
    .filter((s) => (s.duration ?? 0) >= 8)
    .sort((a, b) => (b.duration ?? 0) - (a.duration ?? 0))
    .slice(0, 3)
    .map((s) => ({
      sourceURL: (s.sourceURL || 'inline').slice(0, 200),
      invoker: (s.invoker || 'script').slice(0, 120),
      duration: Math.round(s.duration ?? 0),
    }));

  return {
    duration: Math.round(entry.duration),
    blockingDuration: Math.round(entry.blockingDuration ?? Math.max(0, entry.duration - 50)),
    path,
    timestamp: new Date().toISOString(),
    scripts,
  };
}

let installed = false;

const snapshot: PerfSnapshot = {
  lcpMs: null,
  cls: 0,
  inpMs: null,
  loafCount: 0,
  recentLoafs: [],
};

function currentPath(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.pathname}${window.location.search}`;
}

function sendBeaconIfConfigured(payload: Record<string, unknown>): void {
  const endpoint = (
    typeof import.meta !== 'undefined'
      ? (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_TELEMETRY_ENDPOINT
      : undefined
  )?.trim();
  if (!endpoint || typeof navigator === 'undefined') return;
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }));
    }
  } catch {
    // Telemetry must never impact app execution.
  }
}

export function getPerfSnapshot(): PerfSnapshot {
  return {
    ...snapshot,
    recentLoafs: [...snapshot.recentLoafs],
  };
}

/**
 * Installs one-time native PerformanceObservers for Core Web Vitals (LCP, CLS, INP)
 * and the Long Animation Frames API (LoAF) for real interaction jank attribution.
 * Exposes a read-only diagnostic snapshot at `window.__LM_PERF__`.
 */
export function installWebVitalsTelemetry(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  (window as Window & { __LM_PERF__?: () => PerfSnapshot }).__LM_PERF__ = getPerfSnapshot;

  if (typeof PerformanceObserver === 'undefined') return;

  // 1. Largest Contentful Paint (LCP)
  try {
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) {
        snapshot.lcpMs = Math.round(last.startTime);
      }
    });
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {
    // Unsupported in this engine.
  }

  // 2. Cumulative Layout Shift (CLS)
  try {
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<
        PerformanceEntry & { value?: number; hadRecentInput?: boolean }
      >) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') {
          snapshot.cls = Math.round((snapshot.cls + entry.value) * 10000) / 10000;
        }
      }
    });
    clsObserver.observe({ type: 'layout-shift', buffered: true });
  } catch {
    // Unsupported in this engine.
  }

  // 3. Interaction to Next Paint (INP via Event Timing)
  try {
    const inpObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<
        PerformanceEntry & { interactionId?: number; duration: number }
      >) {
        if (entry.interactionId && entry.interactionId > 0) {
          const ms = Math.round(entry.duration);
          if (snapshot.inpMs === null || ms > snapshot.inpMs) {
            snapshot.inpMs = ms;
          }
        }
      }
    });
    inpObserver.observe({
      type: 'event',
      buffered: true,
      durationThreshold: 40,
    } as PerformanceObserverInit);
  } catch {
    // Unsupported in this engine.
  }

  // 4. Long Animation Frames API (LoAF) — attributes slow frames (>50ms) to exact scripts
  try {
    const loafObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as RawLoafEntry[]) {
        const sample = summarizeLoafEntry(entry, currentPath());
        if (!sample) continue;
        snapshot.loafCount += 1;
        snapshot.recentLoafs.push(sample);
        if (snapshot.recentLoafs.length > MAX_STORED_LOAFS) {
          snapshot.recentLoafs.shift();
        }
        if (sample.blockingDuration >= 150) {
          sendBeaconIfConfigured({ kind: 'loaf', ...sample });
        }
      }
    });
    loafObserver.observe({ type: 'long-animation-frame', buffered: true });
  } catch {
    // LoAF is currently Chromium-only; silently ignored on engines without support.
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      sendBeaconIfConfigured({
        kind: 'web_vitals_summary',
        path: currentPath(),
        ...getPerfSnapshot(),
      });
    }
  });
}
