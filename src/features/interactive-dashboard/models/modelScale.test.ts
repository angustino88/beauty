import assert from "node:assert/strict";
import test from "node:test";
import { modelScale } from "./modelScale.ts";

test("without recorded sizes a model keeps its proportions inside the box", () => {
  assert.deepEqual(modelScale([1, 2, 1], [2, 2, 3]), [1, 1, 1]);
  assert.deepEqual(modelScale([1, 2, 1], [2, 2, 3], 0.5), [0.5, 0.5, 0.5]);
});

test("a fully recorded size is matched exactly, whatever the model's proportions or library scale", () => {
  const size = [0.5, 2, 1] as const, box = [0.8, 2.2, 1.2] as const;
  const drawn = modelScale(size, box, 0.7, [true, true, true]).map((scale, axis) => scale * size[axis]);
  drawn.forEach((value, axis) => assert.ok(Math.abs(value - box[axis]) < 1e-9));
});

test("an axis with no recorded size follows the other free axes only", () => {
  assert.deepEqual(modelScale([1, 1, 1], [0.1, 2, 3], 1, [true, false, false]), [0.1, 2, 2]);
});
