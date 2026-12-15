import assert from "node:assert/strict";
import { test } from "node:test";
import { attemptKeys, newIdempotencyKey } from "./idempotency.ts";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("creates v4 UUIDs, also without crypto.randomUUID", () => {
  assert.match(newIdempotencyKey(), UUID);
  const original = globalThis.crypto.randomUUID;
  Object.defineProperty(globalThis.crypto, "randomUUID", {
    value: undefined,
    configurable: true,
  });
  try {
    assert.match(newIdempotencyKey(), UUID);
  } finally {
    Object.defineProperty(globalThis.crypto, "randomUUID", {
      value: original,
      configurable: true,
    });
  }
});

test("reuses the key for a retried body and renews it after success or a new body", () => {
  let n = 0;
  const keys = attemptKeys(() => `k${++n}`);
  assert.equal(keys.keyFor("book:1"), "k1");
  assert.equal(keys.keyFor("book:1"), "k1");
  assert.equal(keys.keyFor("book:2"), "k2");
  keys.settle();
  assert.equal(keys.keyFor("book:2"), "k3");
});
