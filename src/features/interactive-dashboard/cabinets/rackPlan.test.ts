import assert from "node:assert/strict";
import { test } from "node:test";
import {
  emptyPlan,
  placement,
  readPlan,
  validation,
  pitch,
  usage,
} from "./rackPlan.ts";

test("migrate legacy racks, reject unsafe input and round-trip v2", () => {
  const p = readPlan({
    frame: "compute",
    mounts: [{ unit: 41, id: "server" }],
  });
  assert.equal(pitch, 0.04445);
  assert.equal(p.version, 2);
  assert.equal(p.mounts[0].deviceId, "server");
  assert.deepEqual(readPlan(JSON.parse(JSON.stringify(p))), p);
  for (const change of [
    { version: 3 },
    { frame: "missing" },
    { widthMm: 640 },
    { mounts: [p.mounts[0], p.mounts[0]] },
    { mounts: [{ ...p.mounts[0], uHeight: 1 }] },
  ])
    assert.throws(() => readPlan({ ...p, ...change }));
});
test("shared U counts once and both sets of connectors need space", () => {
  const p = emptyPlan();
  p.mounts = [placement("switch", 1), placement("switch", 1, "rear")];
  assert.deepEqual(usage(p), {
    units: 1,
    kg: 10,
    watts: { left: 200, right: 0 },
  });
  assert.equal(validation(p).errors.length, 0);
  assert.match(validation(p).warnings[0], /cold/);
  p.rearMm = 230;
  assert.match(validation(p).errors[0], /overlap/);
  p.mounts = [placement("gpu", 1)];
  assert.match(validation(p).errors[0], /clearance/);
});
test("shelf footprint, 0U channels and upper half loads", () => {
  const p = emptyPlan();
  p.mounts = [placement("mac-mini", 1), placement("mac-mini", 1)];
  assert.match(validation(p).errors[0], /overlap/);
  p.mounts[1].xMm = 0;
  p.mounts.push(
    placement("pdu", 0),
    placement("manager", 0),
    placement("gpu", 39),
  );
  assert.match(validation(p).errors[0], /channel/);
  p.mounts[3].side = "right";
  assert.equal(validation(p).errors.length, 0);
  assert.equal(usage(p).units, 6);
  assert.match(validation(p).warnings[0], /tipping/);
  p.loadKg = usage(p).kg;
  p.pduWatts.left = usage(p).watts.left;
  assert.deepEqual(validation(p).errors, []);
  p.loadKg--;
  p.pduWatts.left--;
  assert.equal(validation(p).errors.length, 2);
});
