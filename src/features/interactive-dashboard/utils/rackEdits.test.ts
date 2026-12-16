import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IDashboardRackItem } from "../../spaces/room/types.ts";
import { applyOverrides, describeEdit, placedItem, settleOverrides, undoRequest } from "./rackEdits.ts";

const base = { sku: "S", category: "Server", power_draw_w: 300 };
const a: IDashboardRackItem = { ...base, equipment_id: 1, name: "A", rack_unit: 10, rack_unit_height: 2, rack_face: "front" };
const b: IDashboardRackItem = { ...base, equipment_id: 2, name: "B", rack_unit: 4, rack_unit_height: 1, rack_face: "rear" };
const moved = placedItem({ ...base, equipment_id: 1, name: "A" }, { unit: 20, height: 2, face: "front", mountType: "rails" });

describe("rack edits", () => {
  it("shows pending moves and unmounts at once", () => {
    const shown = applyOverrides([a, b], new Map([[1, moved], [2, null]]));
    assert.deepEqual(shown.map((item) => [item.equipment_id, item.rack_unit]), [[1, 20]]);
  });

  it("keeps an edit until the server's items show it", () => {
    const pending = new Map([[1, moved], [2, null]]);
    assert.equal(settleOverrides(pending, [a, b]).size, 2);
    assert.deepEqual([...settleOverrides(pending, [{ ...a, rack_unit: 20 }]).keys()], []);
  });

  it("undoes a move, a mount and an unmount with the reverse call", () => {
    assert.deepEqual(undoRequest({ equipmentId: 1, name: "A", before: a, after: moved }), {
      kind: "mount",
      equipmentId: 1,
      placement: { unit: 10, height: 2, face: "front", mountType: "rails", zeroUSide: null, depthMm: null, shelfOffsetMm: null },
    });
    assert.deepEqual(undoRequest({ equipmentId: 1, name: "A", before: null, after: moved }), { kind: "unmount", equipmentId: 1 });
    assert.equal(undoRequest({ equipmentId: 2, name: "B", before: b, after: null }).kind, "mount");
  });

  it("drops mount details that do not go with the mount type", () => {
    const item = placedItem({ ...base, equipment_id: 3, name: "C" }, {
      unit: 1, height: 1, face: "front", mountType: "rails", zeroUSide: "left", shelfOffsetMm: 30,
    });
    assert.equal(item.zero_u_side, null);
    assert.equal(item.shelf_offset_mm, null);
  });

  it("describes an edit for the undo button", () => {
    assert.equal(describeEdit({ equipmentId: 1, name: "A", before: a, after: moved }), "Moved A to U20–21 front");
    assert.equal(describeEdit({ equipmentId: 2, name: "B", before: b, after: null }), "Unmounted B from U4 rear");
  });
});
