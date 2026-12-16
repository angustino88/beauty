import { test } from "node:test";
import assert from "node:assert/strict";
import { Motion, blocked, hinge, joint, snap, rad } from "./joints.ts";
const door = hinge("front"),
  slide = joint("rail.front.2", "prismatic", "z", 1);
test("two simultaneous springs reverse without overshoot and go idle", () => {
  const motion = new Motion();
  const target = { [door.id]: Math.PI, [slide.id]: 1 };
  motion.advance([door, slide], target, 0.04);
  assert.ok(motion.values[door.id] > 0 && motion.values[slide.id] > 0);
  target[door.id] = 0;
  for (let n = 0; n < 100; n++) motion.advance([door, slide], target, 1 / 60);
  assert.deepEqual(motion.values, target);
  assert.equal(motion.advance([door, slide], target, 0.05), false);
  assert.equal(snap(door, 105 * rad), 110 * rad);
});
test("both the physical position and requested pose guard an interrupted slide", () => {
  const p = { locked: false, stabiliser: false };
  const open = { [door.id]: Math.PI };
  const out = { ...open, [slide.id]: 1 };
  assert.match(blocked(slide, 1, open, {}, p), /90/);
  assert.match(blocked(door, 0, open, out, p), /Retract/);
  assert.match(
    blocked(slide, 1, { ...open, "rail.rear.3": 1 }, open, p),
    /stabiliser/,
  );
  assert.equal(
    blocked(slide, 1, { ...open, "rail.rear.3": 1 }, open, {
      ...p,
      stabiliser: true,
    }),
    "",
  );
  assert.match(
    blocked(slide, 0, out, { ...out, "fold.front.2.kvm": 1 }, p),
    /Fold/,
  );
  assert.match(blocked(door, 1, {}, {}, { ...p, locked: true }), /Unlock/);
});
