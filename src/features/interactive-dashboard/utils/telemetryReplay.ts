import type { History, MetricKey } from "@/features/telemetry/types";
import type { StationData } from "../types";
import type { Overlay } from "./overlays";

/** Hours a replay covers, at the backend's 1-hour rollup (24 points per station and metric). */
export const REPLAY_HOURS = 24;

/** Metric behind each overlay that has telemetry; capacity has none. */
export const REPLAY_METRIC: Partial<Record<Overlay, MetricKey>> = {
  temperature: "temperature_c",
  humidity: "humidity_percent",
  power: "power_w",
};

export interface Replay {
  metric: MetricKey;
  /** Bucket starts, oldest first (ISO strings as the API sends them). */
  times: string[];
  /** Station id → value per bucket (`null` where the station reported nothing). */
  byStation: Map<number, (number | null)[]>;
}

/** Station series of one metric from a room history read with `include_descendants`. */
export function buildReplay(history: History | undefined, metric: MetricKey): Replay | null {
  if (!history) return null;
  const series = history.series.filter((item) => item.target?.type === "station" && item.metric.id === metric);
  const times = [...new Set(series.flatMap((item) => item.points.map((point) => point.observed_at)))].sort(
    (a, b) => Date.parse(a) - Date.parse(b),
  );
  if (times.length === 0) return null;
  const index = new Map(times.map((time, i) => [time, i]));
  const byStation = new Map<number, (number | null)[]>();
  for (const item of series) {
    const values = byStation.get(item.target.id) ?? Array<number | null>(times.length).fill(null);
    for (const point of item.points) {
      const value = Number(point.value);
      if (Number.isFinite(value)) values[index.get(point.observed_at) ?? 0] = value;
    }
    byStation.set(item.target.id, values);
  }
  return { metric, times, byStation };
}

/** Stations as they read at one replay bucket: only the replayed metric changes. Power arrives in W, shown in kW. */
export function stationsAt(stations: StationData[], replay: Replay | null, frame: number): StationData[] {
  if (!replay) return stations;
  const at = Math.max(0, Math.min(replay.times.length - 1, Math.round(frame)));
  return stations.map((station) => {
    const value = replay.byStation.get(station.id)?.[at] ?? null;
    if (replay.metric === "temperature_c") return { ...station, temperature: value };
    if (replay.metric === "humidity_percent") return { ...station, humidity: value };
    if (replay.metric === "power_w") return { ...station, powerUsage: value == null ? null : value / 1000 };
    return station;
  });
}

/** The 24-hour window ending at the last whole hour, so the newest bucket is complete. */
export function replayWindow(now: Date): { observed_at_gte: string; observed_at_lt: string } {
  const to = new Date(now);
  to.setUTCMinutes(0, 0, 0);
  const from = new Date(to.getTime() - REPLAY_HOURS * 3600_000);
  return { observed_at_gte: from.toISOString(), observed_at_lt: to.toISOString() };
}
