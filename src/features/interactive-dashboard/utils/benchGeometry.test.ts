import assert from "node:assert/strict";
import test from "node:test";
import { benchPoint, DEFAULT_SURFACE, dragPosition, overlap, positionOnTier } from "./benchGeometry.ts";

test("different-sized devices snap to the same front edge after rotation", () => {
  const neighbour = {
    position: { x_mm: 350, y_mm: 200, level: 0, rotation_deg: 0 },
    footprint: { width: 200, depth: 100 },
  };
  const foot = { width: 160, depth: 80 };
  const result = dragPosition(
    { x_mm: 770, y_mm: 228, level: 0, rotation_deg: 90 },
    DEFAULT_SURFACE, foot, [neighbour], false,
  );
  assert.equal(result.guideY, 150);
  assert.equal(result.position.y_mm, 230);
  assert.equal(benchPoint(result.position, DEFAULT_SURFACE, DEFAULT_SURFACE)[2] + 80,
    benchPoint(neighbour.position, DEFAULT_SURFACE, DEFAULT_SURFACE)[2] + 50);
});

test("angled footprints with overlapping bounding boxes can be physically separated", () => {
  const a = {
    position: { x_mm: 300, y_mm: 300, level: 0, rotation_deg: 45 },
    footprint: { width: 200, depth: 30 },
  };
  const b = { ...a, position: { ...a.position, x_mm: 340, y_mm: 340 } };
  assert.equal(overlap(a, b), false);
  assert.equal(overlap(a, { ...a, position: { ...a.position, y_mm: 325 } }), true);
});

test("moving tiers preserves the bench-relative centre and clamps it to the destination", () => {
  const shelf = { ...DEFAULT_SURFACE, level: 2, depth_mm: 280, origin_y_mm: 520, height_mm: 600 };
  const device = { x_mm: 550, y_mm: 200, level: 0, rotation_deg: 90 };
  const footprint = { width: 240, depth: 120 };
  const moved = positionOnTier(device, DEFAULT_SURFACE, shelf, footprint);
  assert.deepEqual(moved, { ...device, y_mm: 120, level: 2 });
  assert.deepEqual(positionOnTier(moved!, shelf, DEFAULT_SURFACE, footprint), { ...device, y_mm: 640 });
});

test("tier destinations reject devices whose rotated footprint exceeds the shelf", () => {
  const shelf = { ...DEFAULT_SURFACE, level: 1, depth_mm: 280, origin_y_mm: 520, height_mm: 300 };
  const position = { x_mm: 400, y_mm: 700, level: 0, rotation_deg: 90 };
  const footprint = { width: 320, depth: 200 };
  assert.equal(positionOnTier(position, DEFAULT_SURFACE, shelf, footprint), null);
  assert.ok(positionOnTier({ ...position, rotation_deg: 0 }, DEFAULT_SURFACE, shelf, footprint));
});
