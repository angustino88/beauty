import assert from "node:assert/strict";
import test from "node:test";
import { feedRedundancy } from "./feedRedundancy.ts";

test("stations are classed by their configured feeds, in the given order", () => {
  const states = {
    1: { configuredFeeds: ["feed_a", "feed_b"] as ("feed_a" | "feed_b")[] },
    2: { configuredFeeds: ["feed_b"] as ("feed_a" | "feed_b")[] },
    3: { configuredFeeds: [] as ("feed_a" | "feed_b")[] },
  };
  assert.deepEqual(feedRedundancy([3, 2, 1, 4], states), { dual: [1], single: [2], unfed: [3, 4] });
});

test("without a simulation every station is unfed", () => {
  assert.deepEqual(feedRedundancy([1, 2], undefined), { dual: [], single: [], unfed: [1, 2] });
});
