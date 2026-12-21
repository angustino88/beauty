import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Euler, Vector3 } from "three";
import type { IRoomGeometry } from "@/features/spaces/room/types";
import type { FloorSpec } from "../../types";
import {
  clampToRoom, lookAngles, roomBounds, tourEntrancePose, tourStationPose, type TourStation,
} from "../../utils/roomTour";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** Walking pace in metres per second, and with Shift held. */
const WALK_SPEED = 1.4;
const RUN_SPEED = 3;
/** Turning pace with the arrow keys, in radians per second. */
const TURN_SPEED = 1.6;
/** Radians turned per pixel dragged. */
const LOOK_SENSITIVITY = 0.0035;
const MAX_PITCH = 1.25;

const MOVE_KEYS: Record<string, [number, number]> = {
  w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], d: [1, 0],
};
const TURN_KEYS: Record<string, number> = { arrowleft: 1, arrowright: -1, q: 1, e: -1 };

/** The shortest signed turn from angle `from` to angle `to`. */
function turn(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function typing(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  return !!element && (["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName) || element.isContentEditable);
}

/**
 * First-person camera for the room walk. The camera stands at eye height and walks to each stop at a walking
 * pace, turning to face it. Dragging looks around from where it stands; W A S D or the arrow keys walk, Q and E
 * or the left and right arrows turn, and Shift walks faster. The walker stays inside the room.
 * The first stop, with no station, is the room's entrance.
 */
export function TourWalker({ stop, stations, geometry, floor }: {
  stop: TourStation | null;
  stations: readonly TourStation[];
  geometry: IRoomGeometry | null | undefined;
  floor: FloorSpec;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const aspect = size.width / Math.max(1, size.height);
  const pose = useMemo(
    () => (stop ? tourStationPose(stop, stations, floor, aspect) : tourEntrancePose(geometry, floor)),
    [stop, stations, geometry, floor, aspect],
  );
  // The room's floor, grown to take in an entrance that stands beyond its edge.
  const bounds = useMemo(() => {
    const room = roomBounds(floor);
    const [x, , z] = tourEntrancePose(geometry, floor).position;
    return {
      minX: Math.min(room.minX, x), maxX: Math.max(room.maxX, x),
      minZ: Math.min(room.minZ, z), maxZ: Math.max(room.maxZ, z),
    };
  }, [geometry, floor]);
  const element = useThree((state) => state.gl.domElement);
  const yaw = useRef(0);
  const pitch = useRef(0);
  const goal = useRef<{ position: Vector3; yaw: number; pitch: number; look: boolean } | null>(null);
  const keys = useRef(new Set<string>());
  const reducedMotion = useRef(window.matchMedia(REDUCED_MOTION).matches);

  // Start from wherever the overview camera points, so the walk glides down into the room.
  useEffect(() => {
    const angles = new Euler().setFromQuaternion(camera.quaternion, "YXZ");
    yaw.current = angles.y;
    pitch.current = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, angles.x));
  }, [camera]);

  const poseKey = [...pose.position, ...pose.lookAt].map((value) => value.toFixed(3)).join(",");
  useEffect(() => {
    const angles = lookAngles(pose.position, pose.lookAt);
    goal.current = { position: new Vector3(...pose.position), ...angles, look: true };
  }, [poseKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let last: { x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      if (event.button === 0) last = { x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (!last) return;
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      last = { x: event.clientX, y: event.clientY };
      if (dx === 0 && dy === 0) return;
      // Looking around hands the view over: keep walking to the stop but stop turning towards it.
      if (goal.current) goal.current.look = false;
      yaw.current += dx * LOOK_SENSITIVITY;
      pitch.current = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch.current + dy * LOOK_SENSITIVITY));
    };
    const up = () => {
      last = null;
    };
    const keyDown = (event: KeyboardEvent) => {
      if (typing(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (!(key in MOVE_KEYS || key in TURN_KEYS || key === "shift")) return;
      if (key.startsWith("arrow")) event.preventDefault();
      keys.current.add(key);
      if (key !== "shift") goal.current = null;
    };
    const keyUp = (event: KeyboardEvent) => keys.current.delete(event.key.toLowerCase());
    const clear = () => keys.current.clear();
    element.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", clear);
    return () => {
      element.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", clear);
    };
  }, [element]);

  useFrame((state, rawDelta) => {
    const camera = state.camera;
    // Keys move by a capped step so a slow frame cannot carry the walker through a wall; glides use the real time.
    const delta = Math.min(rawDelta, 0.1);
    const next = goal.current;
    if (next) {
      const t = reducedMotion.current ? 1 : 1 - Math.exp(-rawDelta * 2.4);
      camera.position.lerp(next.position, t);
      if (next.look) {
        yaw.current += turn(yaw.current, next.yaw) * t;
        pitch.current += (next.pitch - pitch.current) * t;
      }
      const settled = camera.position.distanceToSquared(next.position) < 1e-5 &&
        (!next.look || (Math.abs(turn(yaw.current, next.yaw)) < 1e-3 && Math.abs(next.pitch - pitch.current) < 1e-3));
      if (settled) goal.current = null;
    }
    const held = keys.current;
    let forward = 0;
    let strafe = 0;
    let spin = 0;
    for (const key of held) {
      if (key in MOVE_KEYS) {
        strafe += MOVE_KEYS[key][0];
        forward += MOVE_KEYS[key][1];
      }
      if (key in TURN_KEYS) spin += TURN_KEYS[key];
    }
    yaw.current += spin * TURN_SPEED * delta;
    if (forward || strafe) {
      const speed = (held.has("shift") ? RUN_SPEED : WALK_SPEED) * delta / Math.hypot(forward, strafe);
      const sin = Math.sin(yaw.current);
      const cos = Math.cos(yaw.current);
      // Yaw 0 looks down -Z; its right-hand side is +X.
      camera.position.x += (-sin * forward + cos * strafe) * speed;
      camera.position.z += (-cos * forward - sin * strafe) * speed;
    }
    if (forward || strafe) {
      const [x, z] = clampToRoom(camera.position.x, camera.position.z, bounds);
      camera.position.x = x;
      camera.position.z = z;
    }
    camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
  });

  return null;
}
