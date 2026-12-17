import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { StationPosition } from "../../spaces/room/stationContents";
import { lowestFreeUnit, rackShelves, rackSizeMissing, shelfForBench } from "./rackShelves.ts";

function position(benches: StationPosition["benches"]): StationPosition {
  return { id: 1, label: "SLOT-1 · Primary Shelf 001", width_mm: null, benches };
}

const bench = (id: number, rack: StationPosition["benches"][number]["rack"] = null) => ({
  id,
  name: `Bench ${id}`,
  visual_model_id: null,
  rack,
  equipment: [],
});

describe("rack shelves", () => {
  it("keeps a bench's backend position", () => {
    const [shelf] = rackShelves(42, [position([bench(1, { rack_unit: 10, rack_unit_height: 2, rack_face: "rear" })])]);
    assert.deepEqual(
      { unit: shelf.unit, height: shelf.height, face: shelf.face, set: shelf.positionSet },
      { unit: 10, height: 2, face: "rear", set: true },
    );
  });

  it("shows an unplaced bench at the lowest free units, clear of equipment and shelves", () => {
    const shelves = rackShelves(
      42,
      [position([bench(1, { rack_unit: 3, rack_unit_height: 2, rack_face: "front" }), bench(2)])],
      [{ rack_unit: 1, rack_unit_height: 2 }],
    );
    const unplaced = shelves.find((shelf) => shelf.bench.id === 2)!;
    assert.equal(unplaced.positionSet, false);
    assert.equal(unplaced.unit, 5);
    assert.equal(unplaced.height, 2);
    assert.deepEqual(shelves.map((shelf) => shelf.unit), [3, 5]);
  });

  it("uses a single unit when two do not fit, and leaves out a bench that fits nowhere", () => {
    const full = [{ rack_unit: 1, rack_unit_height: 3 }];
    assert.equal(rackShelves(4, [position([bench(1)])], full)[0].height, 1);
    assert.deepEqual(rackShelves(3, [position([bench(1)])], full), []);
    assert.equal(lowestFreeUnit(42, [[1, 42]], 1), null);
  });

  it("finds one bench's shelf and flags racks without a size", () => {
    assert.equal(shelfForBench(2, 42, [position([bench(1), bench(2)])])?.unit, 3);
    assert.equal(rackSizeMissing({ modelKind: "rack", capacity: undefined }), true);
    assert.equal(
      rackSizeMissing({
        modelKind: "rack",
        capacity: { rack_units: 42, bench_capacity: null, power_capacity_w: null, power_reserved_w: null, max_load_kg: null, network_port_capacity: null },
      }),
      false,
    );
    assert.equal(rackSizeMissing({ modelKind: "table", capacity: undefined }), false);
  });
});
