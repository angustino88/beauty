import type { StorageActuator } from "../models/api";
import type { RackLayout, RackZone } from "../models/rackZone.ts";

/** One EIA-310 rack unit, in metres. */
export const RACK_UNIT_M = 0.04445;
/** Plinth below the lowest unit and roof above the highest, as in the backend rack shells. */
export const RACK_END_M = 0.09;
/** Rack-mount device width including ears (19 inch). */
export const RACK_DEVICE_WIDTH_M = 0.4826;
/** Cage-nut holes in each unit, measured up from its bottom edge (EIA-310: 6.35, 22.225 and 38.1 mm). */
const HOLE_OFFSETS_M = [0.00635, 0.022225, 0.0381];
/** A smaller gap between the station's height and the drawn rack is rounding, not a mismatch. */
const MISMATCH_TOLERANCE_MM = 10;

export interface StationSizeMm {
  width_mm?: number | null;
  depth_mm?: number | null;
  height_mm?: number | null;
}

/** Real size of a rack in metres, and the height the station records (null when not set). */
export interface RackSize {
  width: number;
  depth: number;
  height: number;
  units: number;
  stationHeight: number | null;
}

const metres = (mm: number | null | undefined) =>
  mm != null && Number.isFinite(mm) && mm > 0 ? mm / 1000 : null;

/**
 * Size of a rack station: width and depth from its layout (600 × 1200 mm when missing), and the height
 * of a rack with its units (U × 44.45 mm + 2 × 90 mm), like the backend's rack shells.
 */
export function rackSize(size: StationSizeMm | null | undefined, units: number | null | undefined): RackSize {
  const count = units != null && Number.isInteger(units) && units > 0 ? units : 42;
  return {
    width: metres(size?.width_mm) ?? 0.6,
    depth: metres(size?.depth_mm) ?? 1.2,
    height: count * RACK_UNIT_M + 2 * RACK_END_M,
    units: count,
    stationHeight: metres(size?.height_mm),
  };
}

/** The rail span of the drawn schematic rack, in the same form as a backend shell's zone. */
export function schematicRackZone(units: number): RackZone {
  return { units, bottomM: RACK_END_M, topM: RACK_END_M + units * RACK_UNIT_M };
}

/**
 * Millimetres the drawn rack differs from the station's recorded height, or null when they agree (or the
 * station records no height). The rack is drawn at its own size; the inspector only reports the difference.
 */
export function rackHeightMismatchMm(stationHeight: number | null, drawnHeight: number): number | null {
  if (stationHeight == null) return null;
  const diff = Math.round((stationHeight - drawnHeight) * 1000);
  return Math.abs(diff) < MISMATCH_TOLERANCE_MM ? null : diff;
}

/** Centre height of unit `u` (1 is the lowest). */
export function unitCentre(layout: RackLayout, u: number): number {
  return layout.bottom + (u - 0.5) * layout.pitch;
}

/** Units that get a printed number on the rails: the first, the last and every fifth. */
export function labelledUnits(units: number): number[] {
  return Array.from({ length: units }, (_, i) => i + 1).filter((u) => u === 1 || u === units || u % 5 === 0);
}

/** Heights of every cage-nut hole along a rail, scaled to the layout's unit pitch. */
export function cageNutHeights(units: number, layout: RackLayout): number[] {
  const scale = layout.pitch / RACK_UNIT_M;
  const heights: number[] = [];
  for (let u = 0; u < units; u += 1) {
    for (const offset of HOLE_OFFSETS_M) heights.push(layout.bottom + u * layout.pitch + offset * scale);
  }
  return heights;
}

/** Where the front and rear rails sit: the front ear plane near the door, the rear rails a rail depth behind. */
export function railPlanes(depth: number): { front: number; rear: number; railDepth: number } {
  const front = depth / 2 - Math.min(0.12, depth * 0.1);
  const railDepth = Math.min(0.8, Math.max(0.3, depth - 0.3));
  return { front, rear: front - railDepth, railDepth };
}

/** Schematic shell doors, the same hinges the backend shells carry: front opens left, rear opens right. */
export const SCHEMATIC_DOORS: StorageActuator[] = [
  { node: "door_front", kind: "hinge", axis: "y", open_angle_deg: -110 },
  { node: "door_rear", kind: "hinge", axis: "y", open_angle_deg: 110 },
];
