import assert from "node:assert/strict";
import { test } from "node:test";
import { rackLayout } from "../models/rackZone.ts";
import {
  RACK_UNIT_M,
  cageNutHeights,
  labelledUnits,
  rackHeightMismatchMm,
  rackSize,
  railPlanes,
  schematicRackZone,
  unitCentre,
} from "./rackGeometry.ts";

test("rackSize uses the station layout and the real rack height for its units", () => {
  const size = rackSize({ width_mm: 800, depth_mm: 1070, height_mm: 2200 }, 45);
  assert.equal(size.width, 0.8);
  assert.equal(size.depth, 1.07);
  assert.equal(size.units, 45);
  assert.ok(Math.abs(size.height - 2.18025) < 1e-9);
  assert.equal(size.stationHeight, 2.2);
});

test("rackSize falls back to a 600 x 1200 mm 42U rack", () => {
  const size = rackSize(null, null);
  assert.deepEqual([size.width, size.depth, size.units, size.stationHeight], [0.6, 1.2, 42, null]);
  assert.ok(Math.abs(size.height - 2.0469) < 1e-9);
  assert.equal(rackSize({ width_mm: 0, depth_mm: -5 }, 0).width, 0.6);
});

test("the schematic zone puts every unit at 44.45 mm through rackLayout", () => {
  const layout = rackLayout(42, 2.0469, schematicRackZone(42));
  assert.ok(Math.abs(layout.bottom - 0.09) < 1e-9);
  assert.ok(Math.abs(layout.pitch - RACK_UNIT_M) < 1e-9);
  assert.ok(Math.abs(unitCentre(layout, 1) - (0.09 + RACK_UNIT_M / 2)) < 1e-9);
});

test("rackHeightMismatchMm reports real differences only", () => {
  assert.equal(rackHeightMismatchMm(null, 2.047), null);
  assert.equal(rackHeightMismatchMm(2.05, 2.047), null);
  assert.equal(rackHeightMismatchMm(2.2, 2.047), 153);
  assert.equal(rackHeightMismatchMm(1.9, 2.047), -147);
});

test("labelledUnits and cageNutHeights follow the rails", () => {
  assert.deepEqual(labelledUnits(12), [1, 5, 10, 12]);
  const layout = rackLayout(2, 1, schematicRackZone(2));
  const holes = cageNutHeights(2, layout);
  assert.equal(holes.length, 6);
  assert.ok(Math.abs(holes[0] - (0.09 + 0.00635)) < 1e-9);
  assert.ok(Math.abs(holes[3] - (0.09 + RACK_UNIT_M + 0.00635)) < 1e-9);
  // A stretched layout scales the hole spacing with the unit pitch.
  const doubled = cageNutHeights(1, { bottom: 0, pitch: 2 * RACK_UNIT_M });
  assert.ok(Math.abs(doubled[2] - 0.0762) < 1e-9);
});

test("railPlanes keeps the front ear plane inside the door and a real rail depth", () => {
  const deep = railPlanes(1.2);
  assert.ok(Math.abs(deep.front - 0.48) < 1e-9);
  assert.ok(Math.abs(deep.railDepth - 0.8) < 1e-9);
  const shallow = railPlanes(0.4);
  assert.ok(shallow.front < 0.2 && shallow.railDepth === 0.3);
});
