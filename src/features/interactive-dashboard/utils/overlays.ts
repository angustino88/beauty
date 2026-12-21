import type { StationData } from "../types.ts";
import { STATION_THRESHOLDS } from "../config/stationThresholds.ts";

export type Overlay = "none" | "temperature" | "humidity" | "power" | "capacity";

export const OVERLAY_LABELS: Record<Overlay, string> = {
  none: "No overlay",
  temperature: "Temperature",
  humidity: "Relative humidity",
  power: "Power draw",
  capacity: "Capacity used",
};

export interface CapacityUse {
  power: number | null;
  load: number | null;
  rackUnits: number | null;
  benches: number | null;
}

/** Share of each rated capacity in use (0–1, may exceed 1); null where the station has no rating. */
export function capacityUse(station: StationData): CapacityUse {
  const capacity = station.capacity;
  const ratio = (used: number | null | undefined, rated: number | null | undefined) =>
    used != null && rated ? used / rated : null;
  return {
    power: ratio(
      capacity?.power_installed_w == null && capacity?.power_reserved_w == null
        ? null : (capacity?.power_installed_w ?? 0) + (capacity?.power_reserved_w ?? 0),
      capacity?.power_capacity_w,
    ),
    load: ratio(capacity?.load_installed_kg, capacity?.max_load_kg),
    rackUnits: ratio(capacity?.rack_units_used, capacity?.rack_units),
    benches: ratio(station.benchCount, station.benchCapacity),
  };
}

/** The tightest constraint: the highest share in use across power, weight, rack units and benches. */
export function capacityPeak(station: StationData): number | null {
  const values = Object.values(capacityUse(station)).filter((value): value is number => value != null);
  return values.length ? Math.max(...values) : null;
}

/** Colourblind-safe perceptually uniform Viridis ramp (cool → hot). */
export const VIRIDIS_STOPS = ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"];

/** Colour ramp used by the heatmap, the metric bars and their legend (cool → hot). */
export const HEAT_STOPS = ["#2563eb", "#06b6d4", "#22c55e", "#eab308", "#f97316", "#dc2626"];

export type ThermalPalette = "classic" | "viridis";

export function heatStopsFor(palette: ThermalPalette = "classic"): string[] {
  return palette === "viridis" ? VIRIDIS_STOPS : HEAT_STOPS;
}

export function overlayValue(station: StationData, overlay: Overlay): number | null {
  if (overlay === "temperature") return station.temperature;
  if (overlay === "humidity") return station.humidity;
  if (overlay === "power") return station.powerUsage;
  if (overlay === "capacity") return capacityPeak(station);
  return null;
}

/**
 * Value range of the overlay. Temperature and humidity use fixed operating bands up to their critical
 * thresholds so colours mean the same in every room; power scales to the busiest station in the room.
 */
export function overlayDomain(stations: StationData[], overlay: Overlay): [number, number] {
  if (overlay === "temperature") return [18, STATION_THRESHOLDS.temperature.critical];
  if (overlay === "humidity") return [20, STATION_THRESHOLDS.humidity.critical];
  if (overlay === "capacity") return [0, 1];
  const values = stations.map((station) => overlayValue(station, overlay)).filter((value): value is number => value != null);
  return [0, Math.max(1, ...values)];
}

export function normalise(value: number, [min, max]: [number, number]) {
  return Math.min(1, Math.max(0, (value - min) / (max - min || 1)));
}

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Colour of a 0–1 value on the heat ramp (or Viridis colorblind-safe ramp). */
export function heatColor(t: number, palette: ThermalPalette = "classic"): [number, number, number] {
  const stops = heatStopsFor(palette);
  const scaled = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(scaled));
  const local = scaled - index;
  const [a, b] = [hexToRgb(stops[index]), hexToRgb(stops[index + 1])];
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * local)) as [number, number, number];
}

export function heatHex(t: number, palette: ThermalPalette = "classic") {
  const [r, g, b] = heatColor(t, palette);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function formatMetric(value: number | null, overlay: Overlay) {
  if (value == null) return "—";
  if (overlay === "capacity") return `${Math.round(value * 100)} %`;
  if (overlay === "humidity") return `${Math.round(value)} %`;
  return overlay === "temperature" ? `${value.toFixed(1)} °C` : `${value.toFixed(1)} kW`;
}
