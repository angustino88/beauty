import type { IRoomGeometry } from "@/features/spaces/room/types";
import type { FloorSpec, StationData } from "../types";
import { roomMmToScene, SCENE_FLOOR_Y } from "./dcimSimulation.ts";

export type TourStation = StationData & { position: NonNullable<StationData["position"]> };

/** Visit placed stations from the front of the room to the back, left to right in each row. */
export function roomTourStops(stations: StationData[]): TourStation[] {
  return stations
    .filter((station): station is TourStation => station.position !== null)
    .sort((a, b) => b.position[2] - a.position[2] || a.position[0] - b.position[0] || a.id - b.id);
}

/** Eye height of a standing person, in metres above the floor. */
export const EYE_HEIGHT_M = 1.6;
/** Vertical field of view of the walk: wider than the overview's 42°, closer to what a person sees. */
export const WALK_FOV_DEG = 62;
/** How far a person keeps from walls and stations while walking. */
const BODY_CLEARANCE_M = 0.35;
/** A stop looks down at most this much: enough for a cart or a desk, never at the floor in front of a rack. */
const MAX_LOOK_DOWN_RAD = 30 * Math.PI / 180;
/** Nearest and farthest a stop stands from the front of its station. */
const MIN_STANDOFF_M = 1;
const MAX_STANDOFF_M = 3.2;

type Point = [number, number, number];

/** Where the walker's eye is and the point it looks at, in scene metres. */
export interface EyePose {
  position: Point;
  lookAt: Point;
}

/** The part of the floor a person can stand on, in scene metres. */
export interface RoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function roomBounds(floor: FloorSpec, margin: number = BODY_CLEARANCE_M): RoomBounds {
  const [minX, , minZ] = roomMmToScene(0, 0, 0, floor);
  const [maxX, , maxZ] = roomMmToScene(floor.floorWidth * 1000, floor.floorDepth * 1000, 0, floor);
  const insetX = Math.min(margin, (maxX - minX) / 2);
  const insetZ = Math.min(margin, (maxZ - minZ) / 2);
  return { minX: minX + insetX, maxX: maxX - insetX, minZ: minZ + insetZ, maxZ: maxZ - insetZ };
}

export function clampToRoom(x: number, z: number, bounds: RoomBounds): [number, number] {
  return [Math.min(bounds.maxX, Math.max(bounds.minX, x)), Math.min(bounds.maxZ, Math.max(bounds.minZ, z))];
}

/** True when a point on the floor is inside a station's footprint grown by `margin`. */
export function insideStation(x: number, z: number, station: TourStation, margin: number = BODY_CLEARANCE_M) {
  const [width, , depth] = station.dimensions;
  const dx = x - station.position[0];
  const dz = z - station.position[2];
  const cos = Math.cos(station.rotation);
  const sin = Math.sin(station.rotation);
  // The station's local X axis lies along (cos, -sin) on the floor and its local Z axis, its front, along (sin, cos).
  const along = dx * cos - dz * sin;
  const across = dx * sin + dz * cos;
  return Math.abs(along) < width / 2 + margin && Math.abs(across) < depth / 2 + margin;
}

/**
 * Stand in front of a station at eye height, far enough back to see its whole width and height, and look at the
 * middle of its front. With a wall or another station closer than that, it stands short of it, or halfway across a
 * narrow aisle.
 */
export function tourStationPose(
  station: TourStation,
  stations: readonly TourStation[],
  floor: FloorSpec,
  aspect: number,
): EyePose {
  const [width, height, depth] = station.dimensions;
  const fx = Math.sin(station.rotation);
  const fz = Math.cos(station.rotation);
  const floorY = station.position[1] + SCENE_FLOOR_Y;
  const verticalHalf = (WALK_FOV_DEG / 2) * Math.PI / 180;
  const horizontalHalf = Math.atan(Math.tan(verticalHalf) * Math.max(0.3, aspect));
  const fitWidth = (width / 2 + 0.15) / Math.tan(horizontalHalf);
  const fitHeight = (height / 2 + 0.15) / Math.tan(verticalHalf);
  const wanted = Math.min(MAX_STANDOFF_M, Math.max(MIN_STANDOFF_M, fitWidth, fitHeight));
  const frontX = station.position[0] + fx * depth / 2;
  const frontZ = station.position[2] + fz * depth / 2;
  const walls = roomBounds(floor, 0);
  const others = stations.filter((other) => other.id !== station.id);
  const spot = (standoff: number): [number, number] => [frontX + fx * standoff, frontZ + fz * standoff];
  // Walk out from the front until a wall or another station: a narrow aisle puts the stop halfway across it.
  let free = Infinity;
  for (let distance = 0.05; distance <= wanted + BODY_CLEARANCE_M; distance += 0.05) {
    const [x, z] = spot(distance);
    const [cx, cz] = clampToRoom(x, z, walls);
    if (Math.abs(cx - x) > 1e-6 || Math.abs(cz - z) > 1e-6 || others.some((other) => insideStation(x, z, other, 0))) {
      free = distance - 0.05;
      break;
    }
  }
  const standoff = Math.max(Math.min(wanted, free - BODY_CLEARANCE_M), Math.min(wanted, free / 2));
  const [x, z] = clampToRoom(...spot(standoff), walls);
  const eyeY = floorY + EYE_HEIGHT_M;
  const reach = Math.hypot(frontX - x, frontZ - z);
  const lookY = Math.max(floorY + Math.min(height * 0.55, EYE_HEIGHT_M - 0.2), eyeY - reach * Math.tan(MAX_LOOK_DOWN_RAD));
  return { position: [x, eyeY, z], lookAt: [frontX, lookY, frontZ] };
}

/**
 * Where the walk starts: just inside the room's first door, looking across the room. A room without a recorded
 * door starts at the middle of its front edge, looking to the back.
 */
export function tourEntrancePose(geometry: IRoomGeometry | null | undefined, floor: FloorSpec): EyePose {
  const widthMm = floor.floorWidth * 1000;
  const depthMm = floor.floorDepth * 1000;
  const eyeMm = EYE_HEIGHT_M * 1000;
  const bounds = roomBounds(floor);
  const centre = roomMmToScene(widthMm / 2, depthMm / 2, 1100, floor);
  for (const wall of floor.measured ? geometry?.walls ?? [] : []) {
    const door = wall.openings?.find((opening) => opening.kind !== "window");
    if (!door) continue;
    const [x0, y0] = wall.from;
    const [x1, y1] = wall.to;
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (length < 1) continue;
    const ux = (x1 - x0) / length;
    const uy = (y1 - y0) / length;
    const along = door.offset_mm + door.width_mm / 2;
    const doorX = x0 + ux * along;
    const doorY = y0 + uy * along;
    // Of the wall's two normals, take the one pointing into the room.
    const inward = -uy * (widthMm / 2 - doorX) + ux * (depthMm / 2 - doorY) >= 0 ? 1 : -1;
    const step = 900;
    const [x, y, z] = roomMmToScene(doorX - uy * inward * step, doorY + ux * inward * step, eyeMm, floor);
    const [cx, cz] = clampToRoom(x, z, bounds);
    return { position: [cx, y, cz], lookAt: centre };
  }
  // No door: stand at the middle of the front, inside the walls if there are any, else just beyond the floor's edge.
  const walled = floor.measured && (geometry?.walls.length ?? 0) > 0;
  const [x, y, z] = roomMmToScene(widthMm / 2, depthMm + (walled ? 0 : 1000), eyeMm, floor);
  return { position: [x, y, walled ? Math.min(bounds.maxZ, z) : z], lookAt: centre };
}

/** Yaw about Y (0 looks down -Z) and pitch that turn a camera at `from` to look at `to`. */
export function lookAngles(from: Point, to: Point): { yaw: number; pitch: number } {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}
