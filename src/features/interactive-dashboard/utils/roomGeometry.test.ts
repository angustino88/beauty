import assert from "node:assert/strict";
import { test } from "node:test";
import type { IRoomFloorTiles, IRoomGeometry } from "@/features/spaces/room/types";
import type { FloorSpec } from "../types";
import { columnBoxes, geometryCounts, tileMarks, wallPieces, wallSpans } from "./roomGeometry.ts";

const FLOOR: FloorSpec = { measured: true, floorWidth: 12, floorDepth: 9, rows: 4, cols: 6 };

const GEOMETRY: IRoomGeometry = {
  schema_version: 1,
  walls: [
    {
      from: [0, 0],
      to: [12000, 0],
      thickness_mm: 200,
      openings: [
        { kind: "window", offset_mm: 6000, width_mm: 1500, sill_mm: 900, height_mm: 1200 },
        { kind: "double_door", offset_mm: 1000, width_mm: 1800, sill_mm: 0, height_mm: 2100 },
      ],
    },
    { from: [0, 0], to: [0, 9000], thickness_mm: 300, openings: [] },
  ],
  columns: [{ x_mm: 5800, y_mm: 4300, width_mm: 400, depth_mm: 400 }],
};

test("a wall splits into solid stretches, a door threshold and a window's sill and glass", () => {
  const spans = wallSpans(12000, GEOMETRY.walls[0].openings ?? [], 1200);
  assert.deepEqual(
    spans.map((span) => [span.kind, span.start, span.end, span.bottom, span.top]),
    [
      ["wall", 0, 1000, 0, 1200],
      ["threshold", 1000, 2800, 0, 20],
      ["wall", 2800, 6000, 0, 1200],
      ["wall", 6000, 7500, 0, 900],
      ["glass", 6000, 7500, 900, 1200],
      ["wall", 7500, 12000, 0, 1200],
    ],
  );
});

test("walls map to the slot frame: x along the width, y toward the front, centred floor", () => {
  const pieces = wallPieces(GEOMETRY, FLOOR);
  const first = pieces[0];
  assert.equal(first.kind, "wall");
  assert.deepEqual(first.size, [1, 1.2, 0.2]);
  // Centre of 0..1000 mm on the back wall: x = -6 + 0.5, z = 0.5 - 4.5 + 0.
  assert.ok(Math.abs(first.position[0] + 5.5) < 1e-9);
  assert.ok(Math.abs(first.position[2] + 4) < 1e-9);
  assert.equal(first.rotationY, 0);
  const side = pieces.find((piece) => piece.size[2] === 0.3);
  assert.ok(side);
  // A wall running toward +y (scene +z) turns by -90°.
  assert.ok(Math.abs(side.rotationY + Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(side.position[2] - (0.5 - 4.5 + 4.5)) < 1e-9);
});

test("nothing is drawn on an unmeasured floor or without geometry", () => {
  assert.deepEqual(wallPieces(GEOMETRY, { ...FLOOR, measured: false }), []);
  assert.deepEqual(wallPieces(null, FLOOR), []);
  assert.deepEqual(columnBoxes(undefined, FLOOR), []);
});

test("columns sit on their footprint centre", () => {
  const [column] = columnBoxes(GEOMETRY, FLOOR);
  assert.ok(Math.abs(column.position[0] - 0) < 1e-9);
  assert.ok(Math.abs(column.position[2] - 0.5) < 1e-9);
  assert.deepEqual(column.size, [0.4, 1.2, 0.4]);
});

test("tile marks carry their grid label and skip tiles off the floor", () => {
  const tiles: IRoomFloorTiles = {
    schema_version: 1,
    tile_mm: 600,
    tiles: [
      { col: 1, row: 2, kind: "perforated", open_percent: 25 },
      { col: 3, row: 0, kind: "cutout" },
      { col: 40, row: 0, kind: "grate", open_percent: 56 },
    ],
  };
  const marks = tileMarks(tiles, FLOOR);
  assert.deepEqual(marks.map((mark) => [mark.kind, mark.label, mark.openPercent]), [
    ["perforated", "AB03", 25],
    ["cutout", "AD01", null],
  ]);
  assert.ok(Math.abs(marks[0].position[0] - (-6 + 0.9)) < 1e-9);
  assert.deepEqual(geometryCounts(GEOMETRY, tiles), { walls: 2, doors: 1, windows: 1, columns: 1, perforated: 2, cutouts: 1 });
});

test("geometry stored without the API's defaults still draws", () => {
  const raw = {
    schema_version: 1,
    walls: [
      { from: [0, 0], to: [12000, 0] },
      { from: [0, 0], to: [0, 9000], openings: [{ kind: "window", offset_mm: 1000, width_mm: 1500 }] },
    ],
  } as unknown as IRoomGeometry;
  const pieces = wallPieces(raw, FLOOR);
  assert.equal(pieces[0].size[2], 0.2);
  assert.deepEqual(
    pieces.filter((piece) => piece.kind === "glass").map((piece) => piece.size[1]),
    [0.3],
  );
  assert.deepEqual(columnBoxes(raw, FLOOR), []);
  assert.deepEqual(geometryCounts(raw, { schema_version: 1 } as unknown as IRoomFloorTiles), {
    walls: 2, doors: 0, windows: 1, columns: 0, perforated: 0, cutouts: 0,
  });
  assert.deepEqual(tileMarks({ schema_version: 1, tiles: [{ col: 0, row: 0, kind: "cutout" }] } as IRoomFloorTiles, FLOOR)[0].sizeM, 0.6);
});
