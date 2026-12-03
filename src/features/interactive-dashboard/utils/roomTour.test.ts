import assert from "node:assert/strict";
import test from "node:test";
import type { StationData } from "../types";
import { roomTourStops, tourStationDistance } from "./roomTour.ts";

const station = (id: number, position: StationData["position"]): StationData => ({
  id, name: String(id), position, modelKind: "generic", dimensions: [1, 2, 1], rotation: 0,
  status: "unknown", temperature: null, humidity: null, powerUsage: null, slotCode: null,
  manufacturer: null, model: null, stationType: null, benchCount: null, benchCapacity: null,
});

test("room tour excludes unplaced stations and visits the front row left to right", () => {
  const stations = [
    station(1, [0, 0, -1]), station(2, [2, 0, 1]), station(3, null), station(4, [-2, 0, 1]),
  ];
  assert.deepEqual(roomTourStops(stations).map(stop => stop.id), [4, 2, 1]);
  assert.deepEqual(stations.map(stop => stop.id), [1, 2, 3, 4]);
});

test("tour framing backs up for large stations and for portrait viewports", () => {
  const wide = tourStationDistance([2, 3, 1], 1.7);
  assert.ok(tourStationDistance([2, 3, 1], 0.65) > wide);
  assert.ok(tourStationDistance([4, 3, 1], 1.7) > wide);
});
