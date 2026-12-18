import type { IRoomDashboardSlot, IRoomGeometry, IRoomWallOpening } from "@/features/spaces/room/types";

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

/** Where a room slot stands on the plan: centre, footprint and clockwise turn, in room millimetres. */
export interface SlotPlace {
  x_mm: number;
  y_mm: number;
  width_mm: number;
  depth_mm: number;
  orientation_degrees: number;
}
export type SlotPlaces = Record<number, SlotPlace>;

/** The footprint a slot without a recorded size is drawn with, the same as the 3D room. */
export const DEFAULT_SLOT_MM: readonly [number, number] = [1200, 800];
export const SLOT_SNAP_MM = 50;

type PlanSlot = Pick<IRoomDashboardSlot, "id" | "row_index" | "col_index" | "x_mm" | "y_mm" | "width_mm" | "depth_mm" | "orientation_degrees">;

function footprint(slot: PlanSlot): [number, number] {
  return slot.width_mm && slot.depth_mm ? [slot.width_mm, slot.depth_mm] : [DEFAULT_SLOT_MM[0], DEFAULT_SLOT_MM[1]];
}

/** Places of the slots that already have coordinates. */
export function slotPlaces(slots: readonly PlanSlot[]): SlotPlaces {
  const places: SlotPlaces = {};
  for (const slot of slots) {
    if (slot.x_mm == null || slot.y_mm == null) continue;
    const [width_mm, depth_mm] = footprint(slot);
    places[slot.id] = { x_mm: slot.x_mm, y_mm: slot.y_mm, width_mm, depth_mm, orientation_degrees: slot.orientation_degrees ?? 0 };
  }
  return places;
}

/** Places every slot not yet on the plan at the centre of its row/column cell, spread over the room. */
export function placeFromGrid(
  slots: readonly PlanSlot[],
  places: SlotPlaces,
  widthMm: number,
  lengthMm: number,
): SlotPlaces {
  const rows = Math.max(1, ...slots.map((slot) => slot.row_index + 1));
  const cols = Math.max(1, ...slots.map((slot) => slot.col_index + 1));
  const next = { ...places };
  for (const slot of slots) {
    if (next[slot.id]) continue;
    const [width_mm, depth_mm] = footprint(slot);
    next[slot.id] = {
      x_mm: Math.round(((slot.col_index + 0.5) * widthMm) / cols / 10) * 10,
      y_mm: Math.round(((slot.row_index + 0.5) * lengthMm) / rows / 10) * 10,
      width_mm,
      depth_mm,
      orientation_degrees: slot.orientation_degrees ?? 0,
    };
  }
  return next;
}

/** A room size that holds every placed slot with a metre to spare, rounded up to 100 mm. */
export function sizeAroundSlots(places: SlotPlaces): [number, number] | null {
  const list = Object.values(places);
  if (!list.length) return null;
  const reach = (axis: "x" | "y") =>
    Math.max(...list.map((place) => (axis === "x" ? place.x_mm : place.y_mm) + Math.hypot(place.width_mm, place.depth_mm) / 2));
  const round = (value: number) => Math.ceil((value + 1000) / 100) * 100;
  return [round(reach("x")), round(reach("y"))];
}

/** Corners of a placed slot, clockwise from its back-left. */
export function slotCorners(place: SlotPlace): Point[] {
  const turn = (place.orientation_degrees * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy]) => {
    const dx = (sx * place.width_mm) / 2;
    const dy = (sy * place.depth_mm) / 2;
    return [place.x_mm + dx * cos - dy * sin, place.y_mm + dx * sin + dy * cos];
  });
}

/** The point in the slot's own frame: x along its width, y along its depth, from its centre. */
function toSlotFrame(point: Point, place: SlotPlace): Point {
  const turn = (-place.orientation_degrees * Math.PI) / 180;
  const dx = point[0] - place.x_mm;
  const dy = point[1] - place.y_mm;
  return [dx * Math.cos(turn) - dy * Math.sin(turn), dx * Math.sin(turn) + dy * Math.cos(turn)];
}

export function pointInSlot(point: Point, place: SlotPlace): boolean {
  const [x, y] = toSlotFrame(point, place);
  return Math.abs(x) <= place.width_mm / 2 && Math.abs(y) <= place.depth_mm / 2;
}

/** Whether a wall's body runs into the slot; a wall that only touches its edge does not. */
export function wallCrossesSlot(wall: Wall, place: SlotPlace): boolean {
  const pad = (wall.thickness_mm ?? DEFAULT_THICKNESS_MM) / 2 - 1;
  const halfW = place.width_mm / 2 + pad;
  const halfD = place.depth_mm / 2 + pad;
  if (halfW <= 0 || halfD <= 0) return false;
  const a = toSlotFrame(wall.from, place);
  const b = toSlotFrame(wall.to, place);
  // Liang–Barsky clip of the wall's centre line against the slot grown by half the wall.
  let low = 0;
  let high = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  const edges: [number, number][] = [[-d[0], a[0] + halfW], [d[0], halfW - a[0]], [-d[1], a[1] + halfD], [d[1], halfD - a[1]]];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) low = Math.max(low, t);
    else high = Math.min(high, t);
    if (low > high) return false;
  }
  return high - low > 1e-6;
}

export interface SlotProblem {
  slotId: number;
  message: string;
  /** Blocking problems are ones the server refuses. */
  blocking: boolean;
}

/** Slots outside the room (refused by the server) and slots a wall runs through or that overlap (warnings). */
export function slotProblems(
  places: SlotPlaces,
  codes: Record<number, string>,
  walls: readonly Wall[],
  widthMm: number,
  lengthMm: number,
): SlotProblem[] {
  const problems: SlotProblem[] = [];
  const entries = Object.entries(places).map(([id, place]) => [Number(id), place] as const);
  for (const [id, place] of entries) {
    const code = codes[id] ?? `#${id}`;
    if (place.x_mm < 0 || place.y_mm < 0 || place.x_mm > widthMm || place.y_mm > lengthMm) {
      problems.push({ slotId: id, blocking: true, message: `Slot ${code} must stand inside the room.` });
    }
    const crossed = walls.findIndex((wall) => wallCrossesSlot(wall, place));
    if (crossed >= 0) problems.push({ slotId: id, blocking: false, message: `Wall ${crossed + 1} runs through slot ${code}.` });
  }
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const [a, pa] = entries[i];
      const [b, pb] = entries[j];
      if (slotsOverlap(pa, pb)) {
        problems.push({ slotId: b, blocking: false, message: `Slots ${codes[a] ?? a} and ${codes[b] ?? b} overlap.` });
      }
    }
  }
  return problems;
}

/** Separating-axis test of two turned rectangles; touching edges do not overlap. */
export function slotsOverlap(a: SlotPlace, b: SlotPlace): boolean {
  const ca = slotCorners(a);
  const cb = slotCorners(b);
  const axes = [ca[1], ca[3], cb[1], cb[3]].map((corner, index) => {
    const origin = index < 2 ? ca[0] : cb[0];
    const v = [corner[0] - origin[0], corner[1] - origin[1]];
    const n = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / n, v[1] / n];
  });
  return axes.every(([ax, ay]) => {
    const project = (corners: Point[]) => corners.map(([x, y]) => x * ax + y * ay);
    const pa = project(ca);
    const pb = project(cb);
    return Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)) > 1;
  });
}

/** Slots whose place differs from what was loaded, as the place-slots request body. */
export function changedPlaces(original: SlotPlaces, places: SlotPlaces): ({ id: number } & SlotPlace)[] {
  return Object.entries(places)
    .map(([id, place]) => ({ id: Number(id), ...place }))
    .filter(({ id, ...place }) => JSON.stringify(original[id]) !== JSON.stringify(place));
}
