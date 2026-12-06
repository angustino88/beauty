import assert from "node:assert/strict";
import test from "node:test";
import { nextRefreshDelay } from "./refreshThrottle.ts";

test("the first message refreshes at once", () => {
  assert.equal(nextRefreshDelay(10_000, null, 2000), 0);
});

test("within the window the refresh waits for the rest of it; after it, at once", () => {
  assert.equal(nextRefreshDelay(10_500, 10_000, 2000), 1500);
  assert.equal(nextRefreshDelay(12_000, 10_000, 2000), 0);
  assert.equal(nextRefreshDelay(15_000, 10_000, 2000), 0);
});
