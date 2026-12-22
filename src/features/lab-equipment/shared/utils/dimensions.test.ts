import assert from "node:assert/strict";
import test from "node:test";
import { dimensionsFromSize, equipmentSizeProblem, formatSize, sizeFromDimensions } from "./dimensions.ts";

test("a stored size reads as width, depth and height, and is written back the same", () => {
  const stored = { width_mm: 482, length_mm: 700.5, height_mm: 88 };
  assert.deepEqual(sizeFromDimensions(stored), { width: 482, depth: 700.5, height: 88 });
  assert.deepEqual(dimensionsFromSize(sizeFromDimensions(stored)), stored);
});

test("missing and unusable values are empty, and an empty size clears the record", () => {
  for (const value of [undefined, null, {}, "x", { width_mm: "10", length_mm: 0, height_mm: -1 }]) {
    assert.deepEqual(dimensionsFromSize(sizeFromDimensions(value)), {});
    assert.equal(formatSize(value), null);
  }
});

test("width and depth go together; height may stand alone", () => {
  assert.equal(equipmentSizeProblem({ width: null, depth: null, height: 90 }), null);
  assert.equal(equipmentSizeProblem({ width: 10, depth: 20, height: null }), null);
  assert.match(equipmentSizeProblem({ width: 10, depth: null, height: 90 })!, /together/);
  assert.match(equipmentSizeProblem({ width: 10, depth: 20_001, height: null })!, /between 1 and 20,000/);
});

test("a size is shown as width × depth × height", () => {
  assert.equal(formatSize({ width_mm: 482, length_mm: 700, height_mm: 88 }), "482 × 700 × 88 mm");
  assert.equal(formatSize({ height_mm: 88 }), "– × – × 88 mm");
});
