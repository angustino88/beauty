import assert from "node:assert/strict";
import test from "node:test";
import { nextAvailable, nextQuarter } from "./availability.ts";
const at = (m: number) => Date.UTC(2026, 3, 1, 23, m);
const iso = (m: number) => new Date(at(m)).toISOString();
const busy = (a: number, b: number) => ({ starts_at: iso(a), ends_at: iso(b) });
test("fits adjacent bookings and crosses midnight", () => {
  assert.equal(
    nextAvailable(at(0), 30, [busy(30, 60)], undefined, at(0)),
    at(0),
  );
  assert.equal(
    nextAvailable(at(5), 30, [busy(80, 120), busy(30, 60)], undefined, at(0)),
    at(120),
  );
});
test("accounts for outstanding loans, rounds partial minutes and blocks overdue loans", () => {
  assert.equal(
    nextAvailable(at(0), 30, [busy(35, 60)], iso(10), at(0)),
    at(60),
  );
  assert.equal(nextAvailable(at(10), 30, [], iso(0), at(0)), null);
  assert.equal(nextAvailable(at(0), 30, [], undefined, at(0) + 100), at(1));
  assert.equal(nextAvailable(at(0), 0, [], undefined, at(0)), null);
  assert.equal(nextQuarter(at(57)), at(60));
});
