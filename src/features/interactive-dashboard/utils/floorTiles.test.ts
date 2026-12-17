import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTileLabel, tileAtScene, tileColumnLabel, tileCounts, tileLabel, tileLabelStep } from "./floorTiles.ts";

test("tile labels follow the backend rule: two column letters from AA and a two-digit row", () => {
  assert.equal(tileLabel(0, 0), "AA01");
  assert.equal(tileLabel(599, 599), "AA01");
  assert.equal(tileLabel(600, 600), "AB02");
  // Column 30 is "BE", as the backend's chr(65 + (30 // 26) % 26) + chr(65 + 30 % 26).
  assert.equal(tileLabel(30 * 600, 3 * 600 + 10), "BE04");
  assert.equal(tileColumnLabel(25), "AZ");
  assert.equal(tileColumnLabel(26), "BA");
  assert.equal(tileLabel(-50, -50), "AA01");
});

test("the tile under a scene point uses the room's back-left corner as origin", () => {
  const floor = { measured: true, floorWidth: 18, floorDepth: 12, rows: 1, cols: 1 };
  // Scene x = -W/2 is the left wall; scene z = 0.5 - D/2 is the back wall.
  assert.deepEqual(tileAtScene(-9 + 0.01, 0.5 - 6 + 0.01, floor), { column: 0, row: 0, label: "AA01" });
  assert.equal(tileAtScene(-9 + 1.25, 0.5 - 6 + 0.61, floor)?.label, "AC02");
  assert.equal(tileAtScene(-20, 0, floor), null);
});

test("tile counts cover partial tiles and label steps keep edge labels apart", () => {
  assert.deepEqual(tileCounts({ floorWidth: 18, floorDepth: 12.1 }), { columns: 30, rows: 21 });
  assert.equal(tileLabelStep(30), 1);
  assert.equal(tileLabelStep(45), 2);
  assert.equal(tileLabelStep(120), 5);
});

test("search text is read as a grid location", () => {
  assert.deepEqual(parseTileLabel("ae4"), { column: 4, row: 3 });
  assert.deepEqual(parseTileLabel(" BE04 "), { column: 30, row: 3 });
  assert.equal(parseTileLabel("rack 4"), null);
  assert.equal(parseTileLabel("AA00"), null);
});
