import { test } from "node:test";
import assert from "node:assert/strict";
import type { StorageCompartment } from "../models/api.ts";
import type { StationData } from "../types.ts";
import { storedEquipment } from "../../spaces/room/stationContents.ts";
import { frontTiles, MAX_FRONT_TILES, stationDeviceCount, stationInterior, type StationDevice } from "./stationInterior.ts";

type Bench = NonNullable<StationData["slots"]>[number]["benches"][number];

const unit = (id: number, extra: Partial<StationDevice> = {}): StationDevice => ({
  id, uid: `u-${id}`, sku: `EQ-${id}`, name: `Unit ${id}`, category: null, bench_id: null, bench_assignment: null,
  station_placement: null, footprint_mm: { width: 200, depth: 150 }, height_mm: 90, ...extra,
});
const stored = (id: number, compartment_id: string | null, position: { x_mm: number; y_mm: number; rotation_deg: number } | null = null) =>
  unit(id, { station_placement: { station_id: 1, compartment_id, position } });
const onLevel = (id: number, level: number) => unit(id, {
  bench_id: 5,
  bench_assignment: { id, role: "", position: 0, is_monitored: false, assigned_at: "", layout: { x_mm: 100, y_mm: 100, level, rotation_deg: 0 } },
});
const compartment = (id: string, extra: Partial<StorageCompartment> = {}): StorageCompartment => ({
  id, label: id, kind: "tray", width_mm: 600, depth_mm: 500, height_mm: 300, attach_to_node: null,
  surface_origin_m: [0, 1, 0], door_nodes: [], ...extra,
});
const tier = (level: number, compartment_id: string | null) => ({
  level, name: `T${level}`, width_mm: 600, depth_mm: 500, height_mm: level * 300, origin_x_mm: 0, origin_y_mm: 0,
  source: "storage_compartment", compartment_id,
});
const bench = (equipment: StationDevice[], surfaces: Bench["surfaces"] = [], rack: Bench["rack"] = null): Bench =>
  ({ id: 5, name: "Bench 5", visual_model_id: null, surfaces, rack, equipment });
const station = (modelKind: StationData["modelKind"], benches: Bench[], extra: Partial<StationData> = {}) => ({
  modelKind, slots: [{ id: 9, label: "P1", width_mm: null, benches }], ...extra,
}) as StationData;
const rackUnits = (rack_units: number) => ({ capacity: { rack_units } as StationData["capacity"] });
const ids = (devices: readonly StationDevice[]) => devices.map((device) => device.id);

test("a rack with trays and no rack units shows bench units on the trays and the rest on their drawer", () => {
  const rack = station("rack", [bench([onLevel(1, 0), onLevel(2, 1)], [tier(0, "tray"), tier(1, "drawer")])]);
  const interior = stationInterior(rack, [compartment("tray"), compartment("drawer", { kind: "drawer" })]);
  assert.deepEqual(interior.tiers.map((entry) => [entry.compartment.id, entry.level]), [["tray", 0]]);
  assert.deepEqual(interior.fronts.map((entry) => [entry.compartment.id, ids(entry.devices)]), [["drawer", [2]]]);
  assert.deepEqual([interior.tiles, interior.shelves], [[], []]);
});

test("without the model's compartments, a rack bench is a shelf at its units, or tiles when the rack has none", () => {
  const placed = bench([unit(1)], [], { rack_unit: 10, rack_unit_height: 3, rack_face: "front" });
  assert.deepEqual(
    stationInterior(station("rack", [placed], rackUnits(42))).shelves.map((shelf) => [shelf.unit, shelf.height, ids(shelf.bench.equipment)]),
    [[10, 3, [1]]],
  );
  assert.deepEqual(ids(stationInterior(station("rack", [placed])).tiles), [1]);
});

test("a compartment behind a door keeps the bench at its rack units", () => {
  const rack = station("rack", [bench([onLevel(1, 0)], [tier(0, "bay")])], rackUnits(42));
  const interior = stationInterior(rack, [compartment("bay", { kind: "locker", door_nodes: ["door"] })]);
  assert.equal(interior.shelves.length, 1);
  assert.deepEqual([interior.tiers, interior.fronts, interior.tiles], [[], [], []]);
});

test("a loose unit in the bay of a rack with rack units is not hidden behind the mounted ones", () => {
  const rack = station("rack", [], { ...rackUnits(42), storedItems: [stored(1, "bay")] });
  const interior = stationInterior(rack, [compartment("bay", { kind: "locker" })]);
  assert.deepEqual([interior.fronts, ids(interior.tiles)], [[], [1]]);
});

test("stored units stand at their saved place on open shelves, on their closed drawer, or on the front when unplaced", () => {
  const position = { x_mm: 150, y_mm: 120, rotation_deg: 90 };
  const cabinet = station("cabinet", [], { storedItems: [stored(1, "shelf", position), stored(2, "drawer"), stored(3, null), stored(4, "gone")] });
  const interior = stationInterior(cabinet, [compartment("shelf", { kind: "shelf" }), compartment("drawer", { kind: "drawer" })]);
  assert.deepEqual(interior.tiers.map((entry) => ids(entry.bench.equipment)), [[1]]);
  assert.deepEqual(interior.tiers[0].bench.equipment[0].bench_assignment?.layout, { ...position, level: 0 });
  assert.deepEqual(interior.fronts.map((entry) => [entry.compartment.id, ids(entry.devices)]), [["drawer", [2]]]);
  assert.deepEqual(ids(interior.tiles), [3, 4]);
});

test("no unit is lost or shown twice", () => {
  const rack = station("rack", [bench([onLevel(1, 0), onLevel(2, 1), onLevel(3, 7), unit(4)], [tier(1, "tray")])], { storedItems: [stored(6, "tray")] });
  const interior = stationInterior(rack, [compartment("tray")]);
  const drawn = interior.tiers.flatMap(({ bench: shown, level }) =>
    shown.equipment.filter((device) => device.bench_assignment?.layout?.level === level).map((device) => device.id));
  assert.deepEqual([...drawn, ...ids(interior.tiles)].sort(), [1, 2, 3, 4, 6]);
});

test("a table leaves its benches to the table top and shows stored units", () => {
  const interior = stationInterior(station("table", [bench([unit(1)])], { storedItems: [stored(2, null)] }));
  assert.deepEqual(ids(interior.tiles), [2]);
});

test("front tiles stay inside their area, do not overlap and are capped", () => {
  for (const count of [1, 2, 7, 23, 500]) {
    const tiles = frontTiles(count, 0.6, 1.4);
    assert.equal(tiles.length, Math.min(count, MAX_FRONT_TILES));
    for (const a of tiles) {
      assert.ok(Math.abs(a.x) + a.width / 2 <= 0.3 + 1e-9);
      assert.ok(a.y - a.height / 2 >= -1e-9 && a.y + a.height / 2 <= 1.4 + 1e-9);
      for (const b of tiles) {
        if (a !== b) assert.ok(Math.abs(a.x - b.x) >= a.width - 1e-9 || Math.abs(a.y - b.y) >= a.height - 1e-9);
      }
    }
  }
  assert.deepEqual(frontTiles(0, 1, 1), []);
});

test("stored units are grouped by station, and an older API sends none", () => {
  const older: Partial<StationDevice> = unit(9);
  delete older.station_placement;
  const equipment = [stored(1, null), unit(2, { bench_id: 5 }), older as StationDevice];
  assert.deepEqual(Object.entries(storedEquipment({ equipment })).map(([id, units]) => [id, ids(units)]), [["1", [1]]]);
  assert.deepEqual(storedEquipment({}), {});
});

test("device count covers benches, rack and storage once, with the plain count of an older API", () => {
  const rackItems = [{ equipment_id: 1 }, { equipment_id: 2 }] as StationData["rackItems"];
  const full = station("rack", [bench([unit(1)])], { rackItems, storedItems: [stored(3, null)], storageItemsCount: 1 });
  assert.equal(stationDeviceCount(full), 3);
  assert.equal(stationDeviceCount({ ...full, storedItems: undefined, storageItemsCount: 4 }), 6);
});
