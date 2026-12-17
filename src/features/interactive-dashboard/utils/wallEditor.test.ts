import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addOpening,
  distanceToWall,
  emptyGeometry,
  freeOpeningOffset,
  geometryPayload,
  geometryProblems,
  normalizeGeometry,
  outlineWalls,
  snapPoint,
  type Wall,
} from "./wallEditor.ts";

const wall = (length: number, openings: Wall["openings"] = []): Wall => ({ from: [0, 0], to: [length, 0], thickness_mm: 200, openings });

test("the outline is four closed walls on the room perimeter", () => {
  const walls = outlineWalls(12_000, 8_000);
  assert.equal(walls.length, 4);
  assert.deepEqual(walls.map((w) => [w.from, w.to]), [
    [[0, 0], [12_000, 0]], [[12_000, 0], [12_000, 8_000]], [[12_000, 8_000], [0, 8_000]], [[0, 8_000], [0, 0]],
  ]);
  assert.deepEqual(geometryProblems({ schema_version: 1, walls, columns: [] }), []);
});

test("snapping prefers a nearby wall end, then the grid, and can keep a wall straight", () => {
  const walls = outlineWalls(6_000, 4_000);
  assert.deepEqual(snapPoint([5_880, 130], walls), [6_000, 0]);
  assert.deepEqual(snapPoint([2_340, 1_960], walls), [2_300, 2_000]);
  assert.deepEqual(snapPoint([3_020, 2_190], [], { anchor: [1_000, 2_000], straight: true }), [3_000, 2_000]);
});

test("a new opening goes to the middle, else to the nearest free stretch, else nowhere", () => {
  assert.equal(freeOpeningOffset(wall(5_000), 900), 2_050);
  const busy = wall(5_000, [{ kind: "window", offset_mm: 1_800, width_mm: 1_400, sill_mm: 900, height_mm: 1_200 }]);
  const door = addOpening(busy, "door");
  assert.ok(door);
  assert.deepEqual(door.openings?.map((o) => [o.kind, o.offset_mm]), [["door", 900], ["window", 1_800]]);
  assert.deepEqual(geometryProblems({ schema_version: 1, walls: [door], columns: [] }), []);
  assert.equal(addOpening(wall(800), "double_door"), null);
});

test("problems mirror the API's rules", () => {
  const geometry = {
    schema_version: 1 as const,
    walls: [
      wall(80),
      { ...wall(3_000, [
        { kind: "door" as const, offset_mm: 0, width_mm: 900 },
        { kind: "door" as const, offset_mm: 800, width_mm: 900 },
        { kind: "window" as const, offset_mm: 2_500, width_mm: 1_000 },
      ]), thickness_mm: 20 },
    ],
    columns: [{ x_mm: 100, y_mm: 100, width_mm: 50, depth_mm: 400 }],
  };
  assert.deepEqual(geometryProblems(geometry).map((p) => p.message), [
    "Wall 1 must be at least 100 mm long.",
    "Wall 2: thickness must be 50–2000 mm.",
    "Wall 2, window runs past the end of the wall.",
    "Wall 2: openings overlap.",
    "Column 1: size must be 100–5000 mm.",
  ]);
});

test("stored geometry gets the API's defaults, and an empty plan clears the room", () => {
  const stored = normalizeGeometry({ schema_version: 1, walls: [{ from: [0, 0], to: [4_000, 0], openings: [{ kind: "window", offset_mm: 100, width_mm: 1_000 }] }] });
  assert.equal(stored.walls[0].thickness_mm, 200);
  assert.deepEqual(stored.walls[0].openings?.[0], { kind: "window", offset_mm: 100, width_mm: 1_000, sill_mm: 900, height_mm: 1_200 });
  assert.deepEqual(geometryPayload(emptyGeometry()), {});
  assert.equal(distanceToWall([2_000, 300], stored.walls[0]), 300);
});
