import assert from "node:assert/strict";
import { test } from "node:test";
import { easeToward } from "./easing.ts";

test("easeToward moves part of the way each frame and snaps when close", () => {
  const next = easeToward(0, 1, 1 / 60);
  assert.ok(next > 0.1 && next < 0.25);
  assert.equal(easeToward(0.99995, 1, 1 / 60), 1);
  // A long frame is capped, so a stalled tab does not jump past the target.
  assert.ok(easeToward(0, 1, 5) < 1);
});
