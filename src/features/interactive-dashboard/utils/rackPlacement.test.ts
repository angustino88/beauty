import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IDashboardRackItem } from "../../spaces/room/types.ts";
import { checkPlacement, feedLoad, type RackPlacement, type RackState } from "./rackPlacement.ts";

function item(id: number, unit: number, height: number, extra: Partial<IDashboardRackItem> = {}): IDashboardRackItem {
  return {
    equipment_id: id,
    sku: `SKU-${id}`,
    name: `Unit ${id}`,
    category: "Server",
    power_draw_w: 400,
    rack_unit: unit,
    rack_unit_height: height,
    rack_face: "front",
    ...extra,
  };
}

function rack(items: IDashboardRackItem[], extra: Partial<RackState> = {}): RackState {
  // 1070 mm deep: 950 mm usable, as on the backend.
  return { units: 42, depthMm: 1070, items, shelves: [], powerCapacityW: 5000, maxLoadKg: 800, loadInstalledKg: 0, ...extra };
}

const at = (unit: number, extra: Partial<RackPlacement> = {}): RackPlacement => ({
  unit,
  height: 1,
  face: "front",
  mountType: "rails",
  ...extra,
});
const NEW = { equipmentId: null, name: "New unit" };

describe("checkPlacement", () => {
  it("accepts free units and refuses units outside the rack", () => {
    assert.equal(checkPlacement(rack([]), at(10), NEW).ok, true);
    assert.deepEqual(checkPlacement(rack([]), at(42, { height: 2 }), NEW).errors, ["U42–43 does not fit: this rack has 42U."]);
  });

  it("refuses units used on the same face, but not by the unit being moved", () => {
    const items = [item(1, 10, 2)];
    assert.match(checkPlacement(rack(items), at(11), NEW).errors[0], /U10–11 is used by Unit 1 on the front/);
    assert.equal(checkPlacement(rack(items), at(11, { height: 2 }), { equipmentId: 1, name: "Unit 1" }).ok, true);
  });

  it("lets half-depth units share units on opposite faces when both depths fit", () => {
    const items = [item(1, 10, 2, { depth_mm: 450 })];
    assert.equal(checkPlacement(rack(items), at(11, { face: "rear", depthMm: 500 }), NEW).ok, true);
    assert.match(checkPlacement(rack(items), at(11, { face: "rear", depthMm: 600 }), NEW).errors[0], /do not fit in 950 mm/);
    assert.match(checkPlacement(rack(items), at(11, { face: "rear" }), NEW).errors[0], /depths are known/);
    assert.match(
      checkPlacement(rack(items, { depthMm: null }), at(11, { face: "rear", depthMm: 300 }), NEW).errors[0],
      /depths are known/,
    );
  });

  it("counts a shelf offset in the depth", () => {
    const items = [item(1, 10, 1, { depth_mm: 400 })];
    const onShelf = at(10, { face: "rear", mountType: "shelf", depthMm: 400, shelfOffsetMm: 200 });
    assert.equal(checkPlacement(rack(items), onShelf, NEW).ok, false);
  });

  it("refuses a unit deeper than the usable depth, and rack shelves", () => {
    assert.match(checkPlacement(rack([]), at(5, { depthMm: 1000 }), NEW).errors[0], /too deep/);
    const shelves = [{ unit: 20, height: 2, name: "Shelf A" }];
    assert.match(checkPlacement(rack([], { shelves }), at(21), NEW).errors[0], /U20–21 is the shelf Shelf A/);
  });

  it("puts 0U units in side channels beside everything else", () => {
    const items = [item(1, 1, 42), item(2, 1, 20, { mount_type: "zero_u", zero_u_side: "left", rack_face: "rear" })];
    const shelves = [{ unit: 5, height: 2, name: "Shelf" }];
    const right = at(1, { height: 20, face: "rear", mountType: "zero_u", zeroUSide: "right" });
    assert.equal(checkPlacement(rack(items, { shelves }), right, NEW).ok, true);
    const left = { ...right, zeroUSide: "left" as const, unit: 15 };
    assert.match(checkPlacement(rack(items), left, NEW).errors[0], /left side channel is used by Unit 2/);
    assert.match(checkPlacement(rack([]), { ...right, zeroUSide: null }, NEW).errors[0], /Choose the side channel/);
  });

  it("refuses mount details that do not go with the mount type", () => {
    assert.match(checkPlacement(rack([]), at(3, { zeroUSide: "left" }), NEW).errors[0], /Only a 0U unit/);
    assert.match(checkPlacement(rack([]), at(3, { shelfOffsetMm: 20 }), NEW).errors[0], /shelf offset/);
  });

  it("warns about power, load and heavy units high in the rack", () => {
    const items = [item(1, 1, 2, { power_draw_w: 4800 })];
    const heavy = { equipmentId: null, name: "UPS", powerW: 300, weightKg: 45 };
    const check = checkPlacement(rack(items, { maxLoadKg: 60, loadInstalledKg: 30 }), at(30, { height: 2 }), heavy);
    assert.equal(check.ok, true);
    assert.deepEqual(check.warnings, [
      "Rated draw would be 5100 W, above the rack's 5000 W.",
      "Load would be 75 kg, above the rack's 60 kg.",
      "45 kg is heavy for U30–31: mount it in the lower half.",
    ]);
  });

  it("does not count a moved unit's own power twice", () => {
    const items = [item(1, 1, 2, { power_draw_w: 4800 })];
    const check = checkPlacement(rack(items), at(5, { height: 2 }), { equipmentId: 1, name: "Unit 1", powerW: 4800 });
    assert.deepEqual(check.warnings, []);
  });
});

describe("feedLoad", () => {
  it("splits the load over A and B and says whether one feed can carry it", () => {
    assert.deepEqual(feedLoad([item(1, 1, 1, { power_draw_w: 1500 }), item(2, 3, 1, { power_draw_w: 1500 })], 5000), {
      totalW: 3000,
      perFeedW: 1500,
      onOneFeedW: 3000,
      perFeedCapacityW: 2500,
      survivesFeedLoss: false,
    });
    assert.equal(feedLoad([], null).survivesFeedLoss, null);
  });
});
