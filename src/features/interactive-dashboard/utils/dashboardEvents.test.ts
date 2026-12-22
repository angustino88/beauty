import assert from "node:assert/strict";
import test from "node:test";
import { dashboardInvalidations } from "./dashboardEvents.ts";

const context = { roomId: 7, stationIds: new Set([11, 12]) };
const event = (event_type: string, data: unknown) => ({ type: "monitoring_update", event_type, data });

test("ignores messages that are not monitoring updates", () => {
  assert.deepEqual(dashboardInvalidations({ type: "STATUS_RELOAD", event_type: "dcim_topology_updated", data: { room_id: 7 } }, context), []);
  assert.deepEqual(dashboardInvalidations(event("something_else", {}), context), []);
});

test("a bench layout change refreshes that bench's layout and mapping", () => {
  assert.deepEqual(dashboardInvalidations(event("bench_layout_updated", { bench_id: 3 }), context), [
    { type: "Bench", id: "layout-3" },
    { type: "ResourceMapping", id: "bench-layout-3" },
  ]);
  assert.deepEqual(dashboardInvalidations(event("bench_layout_updated", {}), context), []);
});

test("a topology change refreshes the topology of the room it names", () => {
  assert.deepEqual(dashboardInvalidations(event("dcim_topology_updated", { room_id: 9 }), context), [
    { type: "DcimTopology", id: 9 },
  ]);
  assert.deepEqual(dashboardInvalidations(event("dcim_topology_updated", null), context), []);
});

test("a rack change in a station on screen refreshes the room layout and topology", () => {
  const expected = [{ type: "Room", id: "layout-7" }, { type: "DcimTopology", id: 7 }];
  assert.deepEqual(dashboardInvalidations(event("rack_layout_updated", { station_id: 12, equipment_id: 5 }), context), expected);
  // Unmounted equipment names no station; it may have left a rack on screen.
  assert.deepEqual(dashboardInvalidations(event("rack_layout_updated", { station_id: null, equipment_id: 5 }), context), expected);
});

test("a storage change in a station on screen refreshes the room layout", () => {
  const change = (data: unknown) => dashboardInvalidations(event("station_storage_layout_updated", data), context);
  assert.deepEqual(change({ station_id: 12, equipment_id: 5 }), [{ type: "Room", id: "layout-7" }]);
  assert.deepEqual(change({ station_id: 12, version: 3 }), [{ type: "Room", id: "layout-7" }]);
  assert.deepEqual(change({ station_id: 99, equipment_id: 5 }), []);
});

test("a rack change elsewhere, or with no room on screen, refreshes nothing", () => {
  assert.deepEqual(dashboardInvalidations(event("rack_layout_updated", { station_id: 99 }), context), []);
  assert.deepEqual(
    dashboardInvalidations(event("rack_layout_updated", { station_id: 12 }), { roomId: null, stationIds: new Set() }),
    [],
  );
});
