import type { StorageActuator } from "../models/api.ts";

export type RackFace = "front" | "rear";

/** A part of a rack that moves: a door (a shell hinge) or a device on its slide rails. */
export interface RackMovingPart {
  id: string;
  kind: "door" | "rail";
  face: RackFace;
  label: string;
}

/** Whether a move is allowed, and the reason shown when it is not. */
export type MotionCheck = { ok: true } | { ok: false; reason: string };

const DOOR_RE = /^(door($|_)|.*_door$|.*_leaf_1$)/;

/** Id of the slide-rail part of a mounted device. */
export const railPartId = (equipmentId: number) => `rail:${equipmentId}`;

const doorLabel = (node: string, face: RackFace) => {
  const side = face === "rear" ? "Rear" : "Front";
  if (node.endsWith("_left") || node.includes("left_")) return `${side} left door`;
  if (node.endsWith("_right") || node.includes("right_")) return `${side} right door`;
  return `${side} door`;
};

/**
 * The moving parts of a rack: the door hinges of its shell (`door_*`, `*_door`, `door`, or bi-fold `*_leaf_1`
 * nodes in the model's storage_spec) and one slide rail per mounted device. Linked child leaves move with their
 * parent door automatically.
 */
export function rackMovingParts(
  actuators: readonly StorageActuator[],
  items: readonly { equipment_id: number; name: string; sku: string; rack_face: string }[],
): RackMovingPart[] {
  const doors = actuators
    .filter((act) => act.kind === "hinge" && !act.linked && DOOR_RE.test(act.node))
    .map((act): RackMovingPart => {
      const face: RackFace = act.node.includes("rear") ? "rear" : "front";
      return { id: act.node, kind: "door", face, label: doorLabel(act.node, face) };
    });
  const rails = items.map(
    (item): RackMovingPart => ({
      id: railPartId(item.equipment_id),
      kind: "rail",
      face: item.rack_face === "rear" ? "rear" : "front",
      label: item.name || item.sku,
    }),
  );
  return [...doors, ...rails];
}

/**
 * Check one open or close against the physical rules of a rack:
 * - a device can't slide out while a door on its face is closed;
 * - a door can't close while a device on its face is out;
 * - only one device per rail pair (face) is out at a time.
 * Closing a device and opening a door are always allowed, so every move can be undone.
 */
export function checkRackMotion(
  partId: string,
  open: ReadonlySet<string>,
  parts: readonly RackMovingPart[],
): MotionCheck {
  const part = parts.find((candidate) => candidate.id === partId);
  if (!part) return { ok: false, reason: "This part does not move." };
  const opening = !open.has(partId);
  const sameFace = parts.filter((other) => other.face === part.face && other.id !== part.id);
  if (part.kind === "door") {
    if (opening) return { ok: true };
    const out = sameFace.find((other) => other.kind === "rail" && open.has(other.id));
    return out
      ? { ok: false, reason: `Slide ${out.label} back in before closing the ${part.label.toLowerCase()}.` }
      : { ok: true };
  }
  if (!opening) return { ok: true };
  const closedDoor = sameFace.find((other) => other.kind === "door" && !open.has(other.id));
  if (closedDoor) return { ok: false, reason: `Open the ${closedDoor.label.toLowerCase()} first.` };
  const otherOut = sameFace.find((other) => other.kind === "rail" && open.has(other.id));
  if (otherOut) {
    return {
      ok: false,
      reason: `Slide ${otherOut.label} back in first: only one device per rail pair can be out.`,
    };
  }
  return { ok: true };
}

/** The open set after a toggle the rules allow; unchanged (with the reason) when they block it. */
export function toggleRackPart(
  partId: string,
  open: ReadonlySet<string>,
  parts: readonly RackMovingPart[],
): { open: ReadonlySet<string>; check: MotionCheck } {
  const check = checkRackMotion(partId, open, parts);
  if (!check.ok) return { open, check };
  const next = new Set(open);
  if (next.has(partId)) next.delete(partId);
  else next.add(partId);
  return { open: next, check };
}
