export type Face = "front" | "rear";
export type InterlockState = { locked: boolean; stabiliser: boolean };
export type Pose = Record<string, number>;
export type Joint = {
  id: string;
  type: "revolute" | "prismatic" | "toggle";
  axis: "x" | "y" | "z";
  min: number;
  max: number;
  value: number;
  snaps?: number[];
};
export const rad = Math.PI / 180;
export const doorStops = [0, 90, 110, 180].map((n) => n * rad);
export const joint = (
  id: string,
  type: Joint["type"],
  axis: Joint["axis"],
  max: number,
  snaps?: number[],
): Joint => ({
  id,
  type,
  axis,
  min: 0,
  max,
  value: 0,
  ...(snaps ? { snaps } : {}),
});
export const hinge = (face: Face) =>
  joint("door." + face, "revolute", "y", Math.PI, doorStops);
export const bounded = (j: Joint, n: number) =>
  Math.max(j.min, Math.min(j.max, n));
export function snap(j: Joint, value: number) {
  return (j.snaps ?? [0, j.max]).reduce((a, b) =>
    Math.abs(a - value) <= Math.abs(b - value) ? a : b,
  );
}

// Exact critically damped response, preserving velocity across reversals.
export class Motion {
  values: Pose = {};
  velocity: Pose = {};
  advance(joints: Joint[], target: Pose, dt: number) {
    let active = false;
    const w = 17,
      t = Math.min(dt, 0.06),
      decay = Math.exp(-w * t);
    for (const j of joints) {
      const k = j.id,
        to = bounded(j, target[k] ?? 0),
        from = this.values[k] ?? 0,
        v = this.velocity[k] ?? 0;
      const delta = from - to,
        c = v + w * delta;
      const value = bounded(j, to + (delta + c * t) * decay);
      const speed = (v - w * c * t) * decay;
      const settled = Math.abs(value - to) < 0.0002 && Math.abs(speed) < 0.002;
      this.values[k] = settled ? to : value;
      this.velocity[k] = settled ? 0 : speed;
      active ||= !settled;
    }
    return active;
  }
}
export function blocked(
  j: Joint,
  to: number,
  targets: Pose,
  actual: Pose,
  frame: InterlockState,
) {
  const k = j.id;
  const [kind, face] = k.split(".");
  const high = (id: string) => Math.max(targets[id] ?? 0, actual[id] ?? 0);
  const low = (id: string) => Math.min(targets[id] ?? 0, actual[id] ?? 0);
  const ids = new Set([...Object.keys(targets), ...Object.keys(actual)]);
  if (k === "door.front" && frame.locked) return "Unlock the front door first.";
  if (
    kind === "door" &&
    to < Math.PI / 2 &&
    [...ids].some(
      (id) => id.startsWith("rail." + face + ".") && high(id) > 0.0001,
    )
  )
    return "Retract the " + face + " slides before closing the door.";
  if (kind === "rail") {
    if (to > 0 && low("door." + face) < Math.PI / 2 - 0.0001)
      return "Open the " + face + " door to at least 90° first.";
    if (
      to > 0 &&
      !frame.stabiliser &&
      [...ids].some(
        (id) => id !== k && id.startsWith("rail.") && high(id) > 0.0001,
      )
    )
      return "Retract the other slide or fit the anti-tip stabiliser.";
    if (
      to < j.max &&
      [...ids].some(
        (id) => id.startsWith("fold." + k.slice(5) + ".") && high(id) > 0.0001,
      )
    )
      return "Fold the screen or cover down before retracting.";
  }
  if (
    kind === "fold" &&
    to > 0 &&
    low("rail." + face + "." + k.split(".")[2]) < 0.9999
  )
    return "Fully extend the slide first.";
  return "";
}
