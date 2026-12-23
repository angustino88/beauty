import type { SiteFloor, SiteRoom } from './types.ts';

/** A room's box on its floor in metres. The backend has no room positions, so the arrangement is a schematic. */
export interface RoomBox {
  room: SiteRoom;
  x: number;
  y: number;
  width: number;
  depth: number;
  /** The room has no recorded size, so the box is a stand-in. */
  isAssumed: boolean;
}

export interface FloorPlan {
  floor: SiteFloor;
  boxes: RoomBox[];
}

export interface BuildingPlan {
  /** Every floor is drawn on the same slab. */
  width: number;
  depth: number;
  floors: FloorPlan[];
}

const ASSUMED = { width: 8, depth: 6 };
const CORRIDOR = 1.5;
const MARGIN = 1.5;

const sizeOf = (room: SiteRoom) =>
  room.length_m && room.width_m
    ? { width: Math.max(room.length_m, room.width_m), depth: Math.min(room.length_m, room.width_m), isAssumed: false }
    : { ...ASSUMED, isAssumed: true };

/** Rows of rooms, deepest first, kept to `rowWidth`; true sizes, invented positions. */
function arrange(rooms: SiteRoom[], rowWidth: number): RoomBox[] {
  const sized = rooms.map((room) => ({ room, ...sizeOf(room) })).sort((a, b) => b.depth - a.depth || b.width - a.width);
  let [x, y, rowDepth] = [MARGIN, MARGIN, 0];
  return sized.map((box) => {
    if (x > MARGIN && x + box.width > rowWidth) {
      [x, y, rowDepth] = [MARGIN, y + rowDepth + CORRIDOR, 0];
    }
    const placed = { ...box, x, y };
    x += box.width + CORRIDOR;
    rowDepth = Math.max(rowDepth, box.depth);
    return placed;
  });
}

/** Arranges every floor's rooms on one shared slab, a little wider than deep. */
export function planBuilding(floors: SiteFloor[]): BuildingPlan {
  const boxes = floors.flatMap((floor) => floor.rooms.map(sizeOf));
  const area = Math.max(
    0,
    ...floors.map((floor) =>
      floor.rooms.map(sizeOf).reduce((sum, room) => sum + (room.width + CORRIDOR) * (room.depth + CORRIDOR), 0),
    ),
  );
  const rowWidth = MARGIN + Math.max(Math.sqrt(area * 1.7), ...boxes.map((box) => box.width), ASSUMED.width);
  const plans = floors.map((floor) => ({ floor, boxes: arrange(floor.rooms, rowWidth) }));
  const placed = plans.flatMap((plan) => plan.boxes);
  return {
    width: MARGIN + Math.max(ASSUMED.width, ...placed.map((box) => box.x + box.width)),
    depth: MARGIN + Math.max(ASSUMED.depth, ...placed.map((box) => box.y + box.depth)),
    floors: plans,
  };
}

export type Vertex = [x: number, y: number];

const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);

/** Isometric drawing position of a point in metres; `z` is up. */
export const iso = (x: number, y: number, z = 0): Vertex => [(x - y) * COS, (x + y) * SIN - z];

/** The three visible faces of a box: its top and the two sides facing the viewer. */
export function boxFaces(x: number, y: number, width: number, depth: number, z: number, height: number) {
  const top = z + height;
  const [back, right, front, left] = [
    [x, y],
    [x + width, y],
    [x + width, y + depth],
    [x, y + depth],
  ];
  const at = ([px, py]: number[], pz: number) => iso(px, py, pz);
  return {
    top: [at(back, top), at(right, top), at(front, top), at(left, top)],
    left: [at(left, top), at(front, top), at(front, z), at(left, z)],
    right: [at(right, top), at(front, top), at(front, z), at(right, z)],
  };
}

export const polygon = (vertices: Vertex[]) => vertices.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
