import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rackLayout, readRackZone } from "./rackZone.ts";

const zone = { schema_version: 1, units: 42, u_bottom_m: 0.09, u_top_m: 1.9569 };

describe("readRackZone", () => {
  it("reads the backend rack shell entry", () => {
    assert.deepEqual(readRackZone({ labmango_rack: zone }), { units: 42, bottomM: 0.09, topM: 1.9569 });
  });

  it("ignores models without a valid entry", () => {
    for (const extras of [
      undefined,
      null,
      {},
      { labmango_storage: {} },
      { labmango_rack: { ...zone, schema_version: 2 } },
      { labmango_rack: { ...zone, units: 0 } },
      { labmango_rack: { ...zone, units: 4.5 } },
      { labmango_rack: { ...zone, u_top_m: 0.05 } },
      { labmango_rack: { ...zone, u_bottom_m: "0.09" } },
    ])
      assert.equal(readRackZone(extras), null);
  });
});

describe("rackLayout", () => {
  it("falls back to 7 %–93 % of the height without a zone", () => {
    const layout = rackLayout(42, 2, null);
    assert.equal(layout.bottom, 0.14);
    assert.ok(Math.abs(layout.pitch * 42 - 1.72) < 1e-9);
  });

  it("follows the rails of a scaled model", () => {
    const parsed = readRackZone({ labmango_rack: zone })!;
    const layout = rackLayout(42, 1.0235, parsed, 0.5);
    assert.ok(Math.abs(layout.bottom - 0.045) < 1e-9);
    assert.ok(Math.abs(layout.pitch - 0.04445 / 2) < 1e-6);
  });

  it("keeps the shell pitch for a station with fewer units", () => {
    const parsed = readRackZone({ labmango_rack: { ...zone, units: 48, u_top_m: 0.09 + 48 * 0.04445 } })!;
    assert.ok(Math.abs(rackLayout(42, 2.313, parsed).pitch - 0.04445) < 1e-9);
  });

  it("stretches a station with more units over the rail span", () => {
    const parsed = readRackZone({ labmango_rack: zone })!;
    assert.ok(Math.abs(rackLayout(48, 2.047, parsed).pitch - (42 * 0.04445) / 48) < 1e-6);
  });
});
