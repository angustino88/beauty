import assert from "node:assert/strict";
import { test } from "node:test";
import { printWidth } from "./printSurface.ts";

test("standalone artwork has four times as many pixels as a mounted device", () => {
  assert.equal(printWidth.standalone, 4096);
  assert.equal(printWidth.standalone, 2 * printWidth.mounted);
  assert.equal(printWidth.room, 512);
});
