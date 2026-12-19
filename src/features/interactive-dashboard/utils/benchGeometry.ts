/** Millimetres measured right and back from the front-left of each surface. */
export interface Surface {
  level: number;
  name: string;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  origin_x_mm: number;
  origin_y_mm: number;
  source: string;
  /** Set when the tier is one of the rack's storage compartments. */
  compartment_id?: string | null;
  /** The one equipment category the tier takes (a monitor carriage holds "Display"); null takes anything. */
  holds?: string | null;
  /** The 3D model a device on this tier is drawn as (a monitor hung on a carriage, with no stand). */
  mount_visual_model_id?: number | null;
  /** How tall a device on the tier may be (a compartment's inside height); null when nothing above limits it. */
  clear_height_mm?: number | null;
}

export interface Footprint {
  width: number;
  depth: number;
}

export interface BenchPosition {
  x_mm: number;
  y_mm: number;
  level: number;
  rotation_deg: number;
}

export type BenchLayout = Record<number, BenchPosition | null>;
export interface PlacedDevice {
  position: BenchPosition;
  footprint: Footprint;
}

export const DEFAULT_SURFACE: Surface = {
  level: 0, name: "Work surface", width_mm: 1600, depth_mm: 800,
  height_mm: 0, origin_x_mm: 0, origin_y_mm: 0, source: "default", compartment_id: null,
};
export const DEFAULT_FOOTPRINT: Footprint = { width: 160, depth: 100 };

export function rotatedFootprint({ width, depth }: Footprint, angle: number): Footprint {
  const radians = angle * Math.PI / 180;
  const c = Math.abs(Math.cos(radians));
  const s = Math.abs(Math.sin(radians));
  return { width: width * c + depth * s, depth: width * s + depth * c };
}

// Account for floating-point error at quarter turns before finding integer centres.
function centreRange(size: number, extent: number) {
  const min = Math.ceil(extent / 2 - 1e-7);
  const max = Math.floor(size - extent / 2 + 1e-7);
  return { min, max };
}

function boundCentre(value: number, size: number, extent: number): number {
  const { min, max } = centreRange(size, extent);
  return min > max ? Math.round(size / 2) : Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * The footprint a device takes on a tier. A tier that holds one category (a monitor carriage) hangs the device on
 * its VESA plate with the stand taken off, so only its width counts: its recorded depth is the stand's.
 */
export function tierFootprint(footprint: Footprint, surface: Surface): Footprint {
  return surface.holds ? { width: footprint.width, depth: Math.min(footprint.depth, surface.depth_mm) } : footprint;
}

/**
 * Taller than the tier's clear height (not checked on a carriage, where the recorded height includes the stand).
 * Like the backend's `height_exceeded` warning this does not stop a placement: the device is saved with a warning.
 */
export function tooTall(surface: Surface, heightMm?: number | null) {
  const clear = surface.clear_height_mm;
  return !surface.holds && clear != null && heightMm != null && heightMm > clear + 1e-7;
}

/** The same rule as the backend: the rotated footprint lies on the tier. */
export function fitsSurface(position: BenchPosition, surface: Surface, footprint: Footprint) {
  const { width, depth } = rotatedFootprint(tierFootprint(footprint, surface), position.rotation_deg);
  const x = centreRange(surface.width_mm, width);
  const y = centreRange(surface.depth_mm, depth);
  return position.level === surface.level && position.x_mm >= x.min && position.x_mm <= x.max &&
    position.y_mm >= y.min && position.y_mm <= y.max;
}

/** Why a device turned by `rotationDeg` cannot go on a tier, in a few words, or null when it fits there. */
export function tierMisfit(surface: Surface, footprint: Footprint, rotationDeg: number): string | null {
  const { width, depth } = rotatedFootprint(tierFootprint(footprint, surface), rotationDeg);
  if (width > surface.width_mm + 1e-7) return `too wide: ${Math.round(width)} mm, ${surface.width_mm} mm across`;
  if (depth > surface.depth_mm + 1e-7) return `too deep: ${Math.round(depth)} mm, ${surface.depth_mm} mm deep`;
  return null;
}

export function clampPosition(position: BenchPosition, surface: Surface, footprint: Footprint): BenchPosition {
  const { width, depth } = rotatedFootprint(tierFootprint(footprint, surface), position.rotation_deg);
  return {
    ...position, level: surface.level,
    x_mm: boundCentre(position.x_mm, surface.width_mm, width),
    y_mm: boundCentre(position.y_mm, surface.depth_mm, depth),
  };
}

/** Preserve the bench-relative centre when changing tiers and move inwards if an edge requires it. */
export function positionOnTier(position: BenchPosition, from: Surface, to: Surface, footprint: Footprint) {
  const candidate = clampPosition({
    ...position,
    x_mm: position.x_mm + from.origin_x_mm - to.origin_x_mm,
    y_mm: position.y_mm + from.origin_y_mm - to.origin_y_mm,
  }, to, footprint);
  return fitsSurface(candidate, to, footprint) ? candidate : null;
}

export function automaticPosition(index: number, count: number, surface: Surface): BenchPosition {
  const cols = Math.min(count || 1, Math.max(1, Math.ceil(Math.sqrt(count * surface.width_mm / surface.depth_mm))));
  const rows = Math.max(1, Math.ceil(count / cols));
  return {
    x_mm: Math.round((0.05 + 0.9 * (index % cols + 0.5) / cols) * surface.width_mm),
    y_mm: Math.round((0.91 - 0.82 * (Math.floor(index / cols) + 0.5) / rows) * surface.depth_mm),
    level: surface.level, rotation_deg: 0,
  };
}

export function benchPoint(position: BenchPosition, surface: Surface, base: Surface): [number, number, number] {
  return [surface.origin_x_mm + position.x_mm - base.width_mm / 2, surface.height_mm,
    base.depth_mm / 2 - surface.origin_y_mm - position.y_mm];
}

export function pointOnSurface(x: number, z: number, surface: Surface, base: Surface) {
  return { x_mm: x + base.width_mm / 2 - surface.origin_x_mm,
    y_mm: base.depth_mm / 2 - surface.origin_y_mm - z };
}

export function overlap(a: PlacedDevice, b: PlacedDevice): boolean {
  if (a.position.level !== b.position.level) return false;
  const angleA = -a.position.rotation_deg * Math.PI / 180;
  const angleB = -b.position.rotation_deg * Math.PI / 180;
  const dx = a.position.x_mm - b.position.x_mm;
  const dy = a.position.y_mm - b.position.y_mm;
  const radius = (footprint: Footprint, relativeAngle: number) =>
    (footprint.width * Math.abs(Math.cos(relativeAngle)) +
      footprint.depth * Math.abs(Math.sin(relativeAngle))) / 2;
  // Test the two edge normals of each footprint. Edges touching are allowed.
  return [angleA, angleA + Math.PI / 2, angleB, angleB + Math.PI / 2].every(axis =>
    Math.abs(dx * Math.cos(axis) + dy * Math.sin(axis)) <
    radius(a.footprint, axis - angleA) + radius(b.footprint, axis - angleB) - 1e-7);
}

function alignAxis(value: number, extent: number, limits: {min: number; max: number}, targets: number[]) {
  let distance = 6; // Magnetic range in physical millimetres.
  let guide: number | undefined;
  let snapped = Math.round(value / 10) * 10;
  for (const target of targets) {
    for (const offset of [0, -extent / 2, extent / 2]) {
      const candidate = target - offset;
      const delta = Math.abs(value - candidate);
      if (delta < distance && Math.round(candidate) >= limits.min && Math.round(candidate) <= limits.max) {
        distance = delta;
        guide = target;
        snapped = Math.round(candidate);
      }
    }
  }
  return { snapped, guide };
}

export function dragPosition(position: BenchPosition, surface: Surface, footprint: Footprint,
  neighbours: PlacedDevice[], free: boolean) {
  if (free) return { position: clampPosition(position, surface, footprint), guideX: undefined, guideY: undefined };
  const xTargets: number[] = [], yTargets: number[] = [];
  for (const other of neighbours) {
    if (other.position.level !== surface.level) continue;
    const bounds = rotatedFootprint(other.footprint, other.position.rotation_deg);
    const { x_mm, y_mm } = other.position;
    xTargets.push(x_mm, x_mm - bounds.width / 2, x_mm + bounds.width / 2);
    yTargets.push(y_mm, y_mm - bounds.depth / 2, y_mm + bounds.depth / 2);
  }
  const bounds = rotatedFootprint(footprint, position.rotation_deg);
  const x = alignAxis(position.x_mm, bounds.width, centreRange(surface.width_mm, bounds.width), xTargets);
  const y = alignAxis(position.y_mm, bounds.depth, centreRange(surface.depth_mm, bounds.depth), yTargets);
  return {
    position: clampPosition({ ...position, x_mm: x.snapped, y_mm: y.snapped }, surface, footprint),
    guideX: x.guide, guideY: y.guide,
  };
}
