import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { activeReservation, computeFloorDimensions, floorSpec, getSlotAnchorPosition, gridCellSize, localDateIso, slotExclusion, toSlotAnchors } from "./slotGrid.ts";
import type { SlotAnchor } from "../types.ts";

describe("getSlotAnchorPosition", () => {
  it("places 0-based grid cells symmetrically inside the room floor bounds", () => {
    const rows = 2;
    const cols = 4;
    const { floorWidth, floorDepth } = computeFloorDimensions(rows, cols);

    const first = getSlotAnchorPosition(0, 0, rows, cols);
    const last = getSlotAnchorPosition(rows - 1, cols - 1, rows, cols);

    assert.ok(first[0] > -floorWidth / 2 && first[0] < 0, `first x=${first[0]} should be inside left half`);
    assert.ok(last[0] > 0 && last[0] < floorWidth / 2, `last x=${last[0]} should be inside right half`);
    assert.equal(Number((first[0] + last[0]).toFixed(6)), 0, "columns should be centered symmetrically around x=0");

    assert.ok(first[2] > 0.5 - floorDepth / 2, `first z=${first[2]} should be inside back edge`);
    assert.ok(last[2] < 0.5 + floorDepth / 2, `last z=${last[2]} should be inside front edge`);
  });
});

describe("room scale", () => {
  const slot = (row: number, col: number, extra = {}) => ({ id: row * 10 + col, row_index: row, col_index: col, slot_code: `S${row}${col}`, rack: null, ...extra });
  const grid = [slot(0, 0), slot(0, 1), slot(1, 0), slot(1, 1)];

  it("draws a slot-grid room at its recorded size, with its cells spread over it", () => {
    const floor = floorSpec({ rows: 2, cols: 2, width_m: 8, length_m: 6 }, grid);
    assert.deepEqual(floor, { measured: false, sized: true, floorWidth: 8, floorDepth: 6, rows: 2, cols: 2 });
    assert.deepEqual(gridCellSize(floor), [4, 3]);
    const [first, , , last] = toSlotAnchors(grid, floor).map((anchor) => anchor.position);
    assert.deepEqual([first[0], first[2]], [-2, 0.5 - 1.5]);
    assert.deepEqual([last[0], last[2]], [2, 0.5 + 1.5]);
  });

  it("does not pad a room without a size to a larger floor", () => {
    assert.deepEqual(computeFloorDimensions(2, 2), { floorWidth: 5.6, floorDepth: 4 });
    const floor = floorSpec({ rows: 2, cols: 2 }, grid);
    assert.equal(floor.sized, false);
    assert.equal(floor.floorWidth, 5.6);
  });

  it("is a true-scale plan once every slot has coordinates", () => {
    const placed = grid.map((item, i) => ({ ...item, x_mm: 1000 + i * 1500, y_mm: 2000 }));
    assert.deepEqual(floorSpec({ rows: 2, cols: 2, width_m: 8, length_m: 6 }, placed), {
      measured: true, sized: true, floorWidth: 8, floorDepth: 6, rows: 2, cols: 2,
    });
  });
});

describe("slot reservations", () => {
  const slot = (extra: Partial<SlotAnchor>) =>
    ({ slotCode: "A01", slotType: "station", status: "usable", reservedFor: "", reservedUntil: null, ...extra }) as SlotAnchor;

  it("lasts through its last day and names the holder", () => {
    const held = slot({ reservedFor: " GPU phase 2 ", reservedUntil: "2026-12-31" });
    assert.deepEqual(activeReservation(held, "2026-12-31"), { holder: "GPU phase 2", until: "2026-12-31" });
    assert.equal(activeReservation(held, "2027-01-01"), null);
    assert.deepEqual(activeReservation(slot({ reservedFor: "Ops" }), "2030-01-01"), { holder: "Ops", until: null });
    assert.equal(activeReservation(slot({}), "2026-12-16"), null);
  });

  it("gives find space a reason for every slot it skips", () => {
    assert.equal(slotExclusion(slot({}), "2026-12-16"), null);
    assert.equal(slotExclusion(slot({ status: "blocked" }), "2026-12-16"), "Slot is blocked");
    assert.equal(slotExclusion(slot({ slotType: "reserved" }), "2026-12-16"), "Slot is reserved");
    assert.equal(
      slotExclusion(slot({ reservedFor: "GPU phase 2", reservedUntil: "2027-01-31" }), "2026-12-16"),
      "Slot is reserved for GPU phase 2 until 2027-01-31",
    );
    assert.equal(slotExclusion(slot({ reservedFor: "Old", reservedUntil: "2026-01-01" }), "2026-12-16"), null);
  });

  it("formats today in local time", () => {
    assert.equal(localDateIso(new Date(2026, 0, 5, 23, 30)), "2026-01-05");
  });
});
