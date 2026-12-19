import type { HistoryResolution, HistorySeries } from './types';

export type HistoryRange = '6h' | '24h' | '7d';

/** Each range asks for the coarsest resolution that still shows its shape (and stays within the API limits). */
export const HISTORY_RANGES: Record<HistoryRange, { label: string; hours: number; resolution: HistoryResolution }> = {
  '6h': { label: '6 hours', hours: 6, resolution: '1m' },
  '24h': { label: '24 hours', hours: 24, resolution: '1m' },
  '7d': { label: '7 days', hours: 24 * 7, resolution: '1h' },
};

export function historyWindow(range: HistoryRange, now: Date = new Date()) {
  const { hours, resolution } = HISTORY_RANGES[range];
  // Rounded to the minute so the query (and its cache key) is stable between renders.
  const to = new Date(Math.floor(now.getTime() / 60_000) * 60_000);
  const from = new Date(to.getTime() - hours * 3_600_000);
  return { observed_at_after: from.toISOString(), observed_at_before: to.toISOString(), resolution };
}

export interface PlotPoint {
  t: number;
  value: number;
  x: number;
  y: number;
}

export interface Plot {
  points: PlotPoint[];
  /** SVG path of the line; a gap in the data (more than three buckets) breaks it. */
  path: string;
  ticks: { value: number; y: number }[];
  min: number;
  max: number;
}

/** Nice round tick step near `span / count` (1, 2, 2.5 or 5 × 10^n). */
export function niceStep(span: number, count = 4): number {
  if (!(span > 0)) return 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10;
  return step * power;
}

/**
 * Lays one series out in a `width` × `height` box: time on x over [from, to], value on y over nice
 * round bounds. Pure, so the geometry is tested without a browser.
 */
export function plotSeries(
  series: Pick<HistorySeries, 'points'>,
  { from, to, width, height, bucketMs }: { from: number; to: number; width: number; height: number; bucketMs: number },
): Plot {
  const raw = series.points
    .map((point) => ({ t: Date.parse(point.observed_at), value: Number(point.value) }))
    .filter((point) => Number.isFinite(point.t) && Number.isFinite(point.value))
    .sort((a, b) => a.t - b.t);
  if (!raw.length) return { points: [], path: '', ticks: [], min: 0, max: 0 };
  const values = raw.map((point) => point.value);
  let low = Math.min(...values);
  let high = Math.max(...values);
  if (low === high) {
    const pad = Math.abs(low) * 0.05 || 1;
    low -= pad;
    high += pad;
  }
  const step = niceStep(high - low);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const span = Math.max(to - from, 1);
  const x = (t: number) => ((t - from) / span) * width;
  const y = (value: number) => height - ((value - min) / (max - min)) * height;
  const points = raw.map((point) => ({ ...point, x: x(point.t), y: y(point.value) }));
  const path = points
    .map((point, index) => {
      const gap = index > 0 && point.t - points[index - 1].t > bucketMs * 3;
      return `${index === 0 || gap ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    })
    .join('');
  const ticks = [];
  for (let value = min; value <= max + step / 2; value += step) {
    ticks.push({ value: Number(value.toFixed(6)), y: y(value) });
  }
  return { points, path, ticks, min, max };
}

/** The plotted point nearest to `x` (for the crosshair). */
export function nearestPoint(points: PlotPoint[], x: number): PlotPoint | null {
  if (!points.length) return null;
  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].x < x) lo = mid;
    else hi = mid;
  }
  return Math.abs(points[lo].x - x) <= Math.abs(points[hi].x - x) ? points[lo] : points[hi];
}
