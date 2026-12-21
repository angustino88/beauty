import assert from "node:assert/strict";
import { test } from "node:test";
import { roomFloorplanSvg } from "./floorplanSvg.ts";
import { heatHex, VIRIDIS_STOPS } from "./overlays.ts";
import { rackShelves } from "./rackShelves.ts";
import { computeRoomRollup } from "./dcimMetrics.ts";
import type { StationData } from "../types.ts";

test("roomFloorplanSvg generates scaled SVG with grid, stations, north arrow, and KPI title block", () => {
  const station: StationData = {
    id: 1,
    name: "Rack Alpha",
    slotCode: "A1",
    stationType: "Server Rack",
    modelKind: "rack",
    status: "online",
    position: [0, 0, 0.5],
    rotation: 0,
    dimensions: [0.6, 2.0, 1.0],
    capacity: { rack_units: 42, rack_units_used: 12, power_capacity_w: 10000, power_installed_w: 3500 },
    rackItems: [],
    slots: [],
    temperature: 22.5,
    humidity: 45,
    powerUsage: 3.5,
  } as unknown as StationData;

  const svg = roomFloorplanSvg({
    roomName: "HIL Lab <1>",
    floor: { floorWidth: 8, floorDepth: 6, measured: true } as never,
    stations: [station],
    tileMm: 600,
    generatedAt: "2026-12-20",
  });

  assert.ok(svg.startsWith('<?xml version="1.0"'));
  assert.ok(svg.includes("HIL Lab &lt;1&gt; — Scaled Floorplan"));
  assert.ok(svg.includes(">A1</text>"));
  assert.ok(svg.includes(">AA</text>"));
  assert.ok(svg.includes(">01</text>"));
  assert.ok(svg.includes("42U"));
  assert.ok(svg.includes("12/42U"));
  assert.ok(svg.includes("2 m"));
});

test("heatHex supports colorblind-safe Viridis ramp without altering classic default", () => {
  assert.equal(heatHex(0, "viridis"), VIRIDIS_STOPS[0]);
  assert.equal(heatHex(1, "viridis"), VIRIDIS_STOPS[VIRIDIS_STOPS.length - 1]);
  assert.notEqual(heatHex(0), heatHex(0, "viridis"));
});

test("computeRoomRollup counts rack items alongside bench equipment and stored devices and rackShelves skips 0U units", () => {
  const station = {
    id: 7,
    name: "Hybrid Rack",
    rackItems: [
      { equipment_id: 10, rack_unit: 1, rack_unit_height: 42, mount_type: "zero_u", rack_face: "rear" },
      { equipment_id: 11, rack_unit: 1, rack_unit_height: 2, mount_type: "rails", rack_face: "front" },
    ],
    slots: [
      {
        label: "Shelf",
        benches: [{ id: 99, name: "Tray Bench", rack: null, equipment: [{ id: 12, name: "Scope", sku: "SC-1" }] }],
      },
    ],
    capacity: { rack_units: 42, rack_units_used: 2 },
    storageItemsCount: 2,
  } as unknown as StationData;

  const rollup = computeRoomRollup([station]);
  assert.equal(rollup.totalDevices, 5);

  const shelves = rackShelves(42, station.slots, station.rackItems);
  assert.equal(shelves.length, 1);
  // 0U unit spanning U1-U42 must NOT block shelf placement; shelf lands at U3 right above the 2U rails unit.
  assert.equal(shelves[0].unit, 3);
});
