import type { IRoomGeometry, IRoomWallOpening } from "@/features/spaces/room/types";

/**
 * Editing helpers for a room's walls, door and window openings and columns, in millimetres on the room floor
 * (x along the width, y along the length, origin at the room's corner). The rules mirror lab-mango's
 * `validate_room_geometry`, so the editor reports a problem before the API rejects the save.
 */

export type Point = [number, number];
export type Wall = IRoomGeometry["walls"][number];
export type Column = NonNullable<IRoomGeometry["columns"]>[number];
export type OpeningKind = IRoomWallOpening["kind"];

export const LIMITS = {
  walls: 64,
  openingsPerWall: 16,
  columns: 128,
  extentMm: 500_000,
  wallMinMm: 100,
  thickness: [50, 2000],
  openingWidth: [300, 10_000],
  openingSill: [0, 5000],
  openingHeight: [300, 6000],
  columnSize: [100, 5000],
} as const;

export const DEFAULT_THICKNESS_MM = 200;
export const SNAP_MM = 100;

/** Sizes a new opening starts with; the API fills the same sill and height when they are missing. */
export const OPENING_DEFAULTS: Record<OpeningKind, { width_mm: number; sill_mm: number; height_mm: number }> = {
  door: { width_mm: 900, sill_mm: 0, height_mm: 2100 },
  double_door: { width_mm: 1800, sill_mm: 0, height_mm: 2100 },
  window: { width_mm: 1200, sill_mm: 900, height_mm: 1200 },
};

export const OPENING_LABELS: Record<OpeningKind, string> = { door: "Door", double_door: "Double door", window: "Window" };

export function emptyGeometry(): IRoomGeometry {
  return { schema_version: 1, walls: [], columns: [] };
}

/** A copy that can be edited freely, with the API's defaults written out. */
export function normalizeGeometry(geometry: IRoomGeometry | null | undefined): IRoomGeometry {
  if (!geometry) return emptyGeometry();
  return {
    schema_version: 1,
    walls: geometry.walls.map((wall) => ({
      from: [wall.from[0], wall.from[1]],
      to: [wall.to[0], wall.to[1]],
      thickness_mm: wall.thickness_mm ?? DEFAULT_THICKNESS_MM,
      openings: (wall.openings ?? []).map((opening) => ({
        ...opening,
        sill_mm: opening.sill_mm ?? OPENING_DEFAULTS[opening.kind].sill_mm,
        height_mm: opening.height_mm ?? OPENING_DEFAULTS[opening.kind].height_mm,
      })),
    })),
    columns: (geometry.columns ?? []).map((column) => ({ ...column })),
  };
}

export function wallLength(wall: Pick<Wall, "from" | "to">): number {
  return Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
}

/** Four walls on the room's inside perimeter, drawn clockwise from the origin corner. */
export function outlineWalls(widthMm: number, lengthMm: number, thicknessMm = DEFAULT_THICKNESS_MM): Wall[] {
  const corners: Point[] = [[0, 0], [widthMm, 0], [widthMm, lengthMm], [0, lengthMm]];
  return corners.map((from, index) => ({
    from: [...from] as Point,
    to: [...corners[(index + 1) % corners.length]] as Point,
    thickness_mm: thicknessMm,
    openings: [],
  }));
}

/**
 * Snap a point while drawing: to a wall end within `reach`, else to the grid; with `straight`, keep the new
 * wall horizontal or vertical from `anchor`.
 */
export function snapPoint(
  point: Point,
  walls: readonly Wall[],
  { anchor, straight = false, reach = 250, grid = SNAP_MM }: { anchor?: Point; straight?: boolean; reach?: number; grid?: number } = {},
): Point {
  let [x, y] = point;
  if (anchor && straight) {
    if (Math.abs(x - anchor[0]) < Math.abs(y - anchor[1])) x = anchor[0];
    else y = anchor[1];
  }
  let best: Point | null = null;
  let bestDistance = reach;
  for (const wall of walls) {
    for (const end of [wall.from, wall.to]) {
      const distance = Math.hypot(end[0] - x, end[1] - y);
      if (distance < bestDistance) {
        best = end;
        bestDistance = distance;
      }
    }
  }
  if (best) return [best[0], best[1]];
  const round = (value: number) => Math.round(value / grid) * grid;
  return [anchor && straight && x === anchor[0] ? x : round(x), anchor && straight && y === anchor[1] ? y : round(y)];
}

/** The first free stretch on a wall wide enough for a new opening, preferring the middle; null when none fits. */
export function freeOpeningOffset(wall: Wall, widthMm: number): number | null {
  const length = Math.floor(wallLength(wall));
  if (widthMm > length) return null;
  const taken = [...(wall.openings ?? [])].sort((a, b) => a.offset_mm - b.offset_mm);
  const gaps: [number, number][] = [];
  let cursor = 0;
  for (const opening of taken) {
    gaps.push([cursor, opening.offset_mm]);
    cursor = Math.max(cursor, opening.offset_mm + opening.width_mm);
  }
  gaps.push([cursor, length]);
  const middle = (length - widthMm) / 2;
  const fits = gaps.filter(([start, end]) => end - start >= widthMm);
  if (!fits.length) return null;
  const offsets = fits.map(([start, end]) => Math.round(Math.min(Math.max(middle, start), end - widthMm)));
  return offsets.reduce((best, offset) => (Math.abs(offset - middle) < Math.abs(best - middle) ? offset : best));
}

export function addOpening(wall: Wall, kind: OpeningKind): Wall | null {
  const defaults = OPENING_DEFAULTS[kind];
  const offset = freeOpeningOffset(wall, defaults.width_mm);
  if (offset === null) return null;
  const openings = [...(wall.openings ?? []), { kind, offset_mm: offset, ...defaults }];
  return { ...wall, openings: openings.sort((a, b) => a.offset_mm - b.offset_mm) };
}

const whole = (value: number) => Number.isInteger(value);
const within = (value: number, [low, high]: readonly [number, number]) => whole(value) && value >= low && value <= high;

export interface GeometryProblem {
  /** `wall:3`, `wall:3:opening:1` or `column:2`, so the editor can point at the item. */
  target: string;
  message: string;
}

/** Every problem the API would reject, in the order it would find them. */
export function geometryProblems(geometry: IRoomGeometry): GeometryProblem[] {
  const problems: GeometryProblem[] = [];
  const { walls } = geometry;
  const columns = geometry.columns ?? [];
  if (walls.length > LIMITS.walls) problems.push({ target: "room", message: `At most ${LIMITS.walls} walls.` });
  if (columns.length > LIMITS.columns) problems.push({ target: "room", message: `At most ${LIMITS.columns} columns.` });
  const inExtent = (value: number) => within(value, [-LIMITS.extentMm, LIMITS.extentMm]);
  walls.forEach((wall, index) => {
    const target = `wall:${index}`;
    const name = `Wall ${index + 1}`;
    if (![...wall.from, ...wall.to].every(inExtent)) {
      problems.push({ target, message: `${name}: ends must be whole millimetres.` });
      return;
    }
    const length = wallLength(wall);
    if (length < LIMITS.wallMinMm) problems.push({ target, message: `${name} must be at least ${LIMITS.wallMinMm} mm long.` });
    const thickness = wall.thickness_mm ?? DEFAULT_THICKNESS_MM;
    if (!within(thickness, LIMITS.thickness)) {
      problems.push({ target, message: `${name}: thickness must be ${LIMITS.thickness[0]}–${LIMITS.thickness[1]} mm.` });
    }
    const openings = [...(wall.openings ?? [])].map((opening, at) => ({ opening, at }));
    if (openings.length > LIMITS.openingsPerWall) {
      problems.push({ target, message: `${name}: at most ${LIMITS.openingsPerWall} openings.` });
    }
    for (const { opening, at } of openings) {
      const where = `${target}:opening:${at}`;
      const label = `${name}, ${OPENING_LABELS[opening.kind].toLowerCase()}`;
      const sill = opening.sill_mm ?? OPENING_DEFAULTS[opening.kind].sill_mm;
      const height = opening.height_mm ?? OPENING_DEFAULTS[opening.kind].height_mm;
      if (!within(opening.offset_mm, [0, LIMITS.extentMm])) problems.push({ target: where, message: `${label}: offset must be 0 or more.` });
      if (!within(opening.width_mm, LIMITS.openingWidth)) {
        problems.push({ target: where, message: `${label}: width must be ${LIMITS.openingWidth[0]}–${LIMITS.openingWidth[1]} mm.` });
      }
      if (!within(sill, LIMITS.openingSill)) problems.push({ target: where, message: `${label}: sill must be 0–${LIMITS.openingSill[1]} mm.` });
      if (!within(height, LIMITS.openingHeight)) {
        problems.push({ target: where, message: `${label}: height must be ${LIMITS.openingHeight[0]}–${LIMITS.openingHeight[1]} mm.` });
      }
      if (opening.offset_mm + opening.width_mm > length + 0.5) problems.push({ target: where, message: `${label} runs past the end of the wall.` });
    }
    const sorted = openings.map(({ opening }) => opening).sort((a, b) => a.offset_mm - b.offset_mm);
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i - 1].offset_mm + sorted[i - 1].width_mm > sorted[i].offset_mm) {
        problems.push({ target, message: `${name}: openings overlap.` });
        break;
      }
    }
  });
  columns.forEach((column, index) => {
    const target = `column:${index}`;
    if (!inExtent(column.x_mm) || !inExtent(column.y_mm)) problems.push({ target, message: `Column ${index + 1}: position must be whole millimetres.` });
    if (!within(column.width_mm, LIMITS.columnSize) || !within(column.depth_mm, LIMITS.columnSize)) {
      problems.push({ target, message: `Column ${index + 1}: size must be ${LIMITS.columnSize[0]}–${LIMITS.columnSize[1]} mm.` });
    }
  });
  return problems;
}

/** What to send: `{}` clears the room's geometry, as the API reads it. */
export function geometryPayload(geometry: IRoomGeometry): IRoomGeometry | Record<string, never> {
  if (!geometry.walls.length && !(geometry.columns ?? []).length) return {};
  return {
    schema_version: 1,
    walls: geometry.walls.map((wall) => ({
      from: wall.from,
      to: wall.to,
      thickness_mm: wall.thickness_mm ?? DEFAULT_THICKNESS_MM,
      openings: [...(wall.openings ?? [])].sort((a, b) => a.offset_mm - b.offset_mm),
    })),
    columns: geometry.columns ?? [],
  };
}

/** A point `offset` mm along a wall from its `from` end. */
export function pointAlong(wall: Pick<Wall, "from" | "to">, offset: number): Point {
  const length = wallLength(wall) || 1;
  const t = offset / length;
  return [wall.from[0] + (wall.to[0] - wall.from[0]) * t, wall.from[1] + (wall.to[1] - wall.from[1]) * t];
}

/** Distance from a point to a wall's centre line, for picking a wall with the pointer. */
export function distanceToWall(point: Point, wall: Pick<Wall, "from" | "to">): number {
  const [x, y] = point;
  const [ax, ay] = wall.from;
  const [bx, by] = wall.to;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSq));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}
