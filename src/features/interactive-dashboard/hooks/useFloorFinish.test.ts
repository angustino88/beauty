import assert from "node:assert/strict";
import { test } from "node:test";
import { FLOOR_FINISHES, floorFinish, floorTileMetres } from "./useFloorFinish.ts";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const saturation = (hex: string) => {
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return (Math.max(...channels) - Math.min(...channels)) / 255;
};

test("floor finishes are neutral and tiles are drawn at their real size", () => {
  // Neutral: little colour of their own, so blue and purple racks and the cyan selection stand out.
  for (const finish of FLOOR_FINISHES) assert.ok(saturation(finish.base) <= 0.08, finish.key);
  // Seams stay subtle against their tile.
  for (const finish of FLOOR_FINISHES) assert.ok(Math.abs(luminance(finish.base) - luminance(finish.seam)) < 0.2, finish.key);
  assert.equal(floorFinish("nope").key, "raised");
  assert.equal(floorTileMetres(floorFinish("raised")), 0.6);
  assert.equal(floorTileMetres(floorFinish("raised"), 500), 0.5);
  assert.equal(floorTileMetres(floorFinish("concrete"), 500), 1.2);
});
