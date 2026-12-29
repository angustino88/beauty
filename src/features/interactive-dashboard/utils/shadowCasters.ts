import type { Mesh, Object3D } from "three";

/** The matrix's diagonal, which turns and sizes change, and its position. */
const PLACE = [0, 5, 10, 12, 13, 14] as const;

/**
 * A number that changes when a mesh that casts a shadow comes, goes, moves, turns or changes size. Lights, fans and
 * cable pulses cast none, so a room where only those move keeps its number. Read it after the world matrices are
 * up to date.
 */
export function shadowCastersMark(root: Object3D): number {
  return addCasters(root, 17);
}

// Runs every frame over every object of the room, hence the plain loops.
function addCasters(node: Object3D, start: number): number {
  let mark = start;
  if (!node.visible) return mark;
  if (node.castShadow && (node as Mesh).isMesh) {
    const { elements } = node.matrixWorld;
    mark = (Math.imul(mark, 31) + (node as Mesh).geometry.id) | 0;
    // To the millimetre.
    for (let i = 0; i < PLACE.length; i++) mark = (Math.imul(mark, 31) + ((elements[PLACE[i]] * 1000) | 0)) | 0;
  }
  const { children } = node;
  for (let i = 0; i < children.length; i++) mark = addCasters(children[i], mark);
  return mark;
}
