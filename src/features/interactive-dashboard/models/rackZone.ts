/** Rail span of a rack model, read from its GLB `asset.extras.labmango_rack` (metres from the floor). */
export interface RackZone {
  units: number;
  bottomM: number;
  topM: number;
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Read the rack zone written by the backend's generated rack shells, or `null` when the model has none
 * (for example the original `server-rack`) or the entry is malformed.
 */
export function readRackZone(extras: unknown): RackZone | null {
  if (!extras || typeof extras !== "object") return null;
  const zone = (extras as { labmango_rack?: unknown }).labmango_rack;
  if (!zone || typeof zone !== "object") return null;
  const { schema_version, units, u_bottom_m, u_top_m } = zone as Record<string, unknown>;
  if (schema_version !== 1) return null;
  if (!isNumber(units) || !Number.isInteger(units) || units < 1 || units > 60) return null;
  if (!isNumber(u_bottom_m) || !isNumber(u_top_m) || u_bottom_m < 0 || u_top_m <= u_bottom_m) return null;
  return { units, bottomM: u_bottom_m, topM: u_top_m };
}

/** Where a rack's units sit inside a model drawn `height` tall. */
export interface RackLayout {
  /** Height of the lowest unit's bottom edge. */
  bottom: number;
  /** Height of one rack unit. */
  pitch: number;
}

/**
 * Lay out `units` rack units in a model scaled to `height`. With a zone, units follow the model's rails
 * (`scale` is the model's vertical scale and `floor` its lowest point, both in model metres); without one,
 * they fill 7 %–93 % of the height, as for the original `server-rack`.
 */
export function rackLayout(
  units: number,
  height: number,
  zone: RackZone | null,
  scale = 1,
  floor = 0,
): RackLayout {
  if (!zone) return { bottom: height * 0.07, pitch: (height * 0.86) / units };
  const span = (zone.topM - zone.bottomM) * scale;
  // A station with more units than the shell has rails for stretches them over the rail span.
  return { bottom: (zone.bottomM - floor) * scale, pitch: span / Math.max(units, zone.units) };
}
