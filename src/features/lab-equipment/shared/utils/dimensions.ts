/**
 * The real size of one unit. The API stores it as `dimensions` with `length_mm` for the depth (front to back);
 * people see and type width × depth × height.
 */

export const MIN_SIZE_MM = 1;
export const MAX_SIZE_MM = 20_000;

export interface SizeMm {
  width: number | null;
  depth: number | null;
  height: number | null;
}

export interface EquipmentDimensions {
  width_mm?: number;
  length_mm?: number;
  height_mm?: number;
}

export const EMPTY_SIZE: SizeMm = { width: null, depth: null, height: null };

const positive = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

export function sizeFromDimensions(dimensions: unknown): SizeMm {
  if (!dimensions || typeof dimensions !== "object") return EMPTY_SIZE;
  const stored = dimensions as Record<string, unknown>;
  return { width: positive(stored.width_mm), depth: positive(stored.length_mm), height: positive(stored.height_mm) };
}

/** What the API is sent: only the sizes that are set, so an empty size becomes `{}`, which clears it. */
export function dimensionsFromSize(size: SizeMm): EquipmentDimensions {
  return {
    ...(size.width != null && { width_mm: size.width }),
    ...(size.depth != null && { length_mm: size.depth }),
    ...(size.height != null && { height_mm: size.height }),
  };
}

export function sameSize(a: SizeMm, b: SizeMm): boolean {
  return a.width === b.width && a.depth === b.depth && a.height === b.height;
}

/** Why a size cannot be saved, or null. A footprint needs width and depth together, as the API requires. */
export function equipmentSizeProblem(size: SizeMm): string | null {
  return sizeRangeProblem(size) ?? ((size.width == null) !== (size.depth == null) ? "Enter width and depth together." : null);
}

export function sizeRangeProblem(size: SizeMm): string | null {
  const bad = [size.width, size.depth, size.height].some(
    (value) => value != null && !(value >= MIN_SIZE_MM && value <= MAX_SIZE_MM),
  );
  return bad ? `Each size must be between ${MIN_SIZE_MM} and ${MAX_SIZE_MM.toLocaleString("en-US")} mm.` : null;
}

/** "480 × 700 × 88 mm" (width × depth × height), with a dash for a side that is not recorded; null for no size. */
export function formatSize(dimensions: unknown): string | null {
  const { width, depth, height } = sizeFromDimensions(dimensions);
  if (width == null && depth == null && height == null) return null;
  return `${[width, depth, height].map((value) => value ?? "–").join(" × ")} mm`;
}
