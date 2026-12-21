import assert from "node:assert/strict";
import test from "node:test";
import type { StationData } from "../types";
import type { IRoomGeometry } from "@/features/spaces/room/types";
import {
  EYE_HEIGHT_M, insideStation, lookAngles, roomBounds, roomTourStops, tourEntrancePose, tourStationPose,
  type TourStation,
} from "./roomTour.ts";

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

// A 9 × 7 m room: scene X runs from -4.5 to 4.5 and Z from -3 to 4, with the floor at y = -1.4.
const floor = { measured: true, floorWidth: 9, floorDepth: 7, rows: 1, cols: 1 };
const round = (point: readonly number[]) => point.map((value) => Number(value.toFixed(3)) + 0);
const placed = (id: number, position: [number, number, number], dimensions: [number, number, number], rotation = 0) =>
  ({ ...station(id, position), dimensions, rotation }) as TourStation;

test("a tour stop stands at eye height in front of its station and looks at its front", () => {
  const rack = placed(1, [0, 0, 0], [0.6, 2, 1.2]);
  const { position, lookAt } = tourStationPose(rack, [rack], floor, 1.7);
  assert.equal(position[1], -1.4 + EYE_HEIGHT_M);
  assert.equal(position[0], 0);
  // The front faces +Z: the eye stands beyond the front face, far enough back to see the 2 m height.
  assert.ok(position[2] > 0.6 + 1.5, `${position[2]}`);
  assert.deepEqual(round(lookAt), round([0, -1.4 + 1.1, 0.6]));
  // Turned to face +X, the stop moves to that side.
  const turned = tourStationPose({ ...rack, rotation: Math.PI / 2 }, [rack], floor, 1.7);
  assert.ok(turned.position[0] > 1.5 && Math.abs(turned.position[2]) < 1e-9);
});

test("a tour stop never stands inside another station or outside the room", () => {
  const bench = placed(1, [0, 0, 2.5], [1.8, 0.9, 0.8]);
  // The wall is 1.1 m in front of the bench, so the stop comes in to keep clear of it.
  const { position } = tourStationPose(bench, [bench], floor, 1.7);
  assert.ok(position[2] <= roomBounds(floor).maxZ + 1e-9);
  const cabinet = placed(2, [0, 0, -1.4], [1, 2, 0.6]);
  const blocker = placed(3, [0, 0, 0.6], [1.2, 1, 0.8]);
  const stop = tourStationPose(cabinet, [cabinet, blocker], floor, 1.7);
  assert.equal(insideStation(stop.position[0], stop.position[2], blocker, 0.3), false);
  // Racks facing each other across a 1.2 m aisle (z -0.4 to 0.8): the stop stays in the aisle, clear of the far row.
  const row = placed(4, [3, 0, -1], [0.6, 2, 1.2]);
  const facing = placed(5, [3, 0, 1.4], [0.6, 2, 1.2], Math.PI);
  const inAisle = tourStationPose(row, [row, facing], floor, 1.7);
  assert.equal(inAisle.position[0], 3);
  assert.ok(inAisle.position[2] > 0 && inAisle.position[2] < 0.8, `${inAisle.position[2]}`);
  assert.equal(insideStation(inAisle.position[0], inAisle.position[2], facing, 0.3), false);
  // Close up, the stop still looks ahead: no more than 30° down.
  assert.ok(lookAngles(inAisle.position, inAisle.lookAt).pitch >= -30 * Math.PI / 180 - 1e-9);
});

test("the walk starts just inside the door, looking into the room", () => {
  const geometry = {
    schema_version: 1,
    walls: [
      { from: [0, 7000], to: [9000, 7000], openings: [{ kind: "door", offset_mm: 1000, width_mm: 1000 }] },
    ],
  } as IRoomGeometry;
  const { position, lookAt } = tourEntrancePose(geometry, floor);
  // The door's centre is at x 1.5 m on the front wall (scene x -3, z 4); the walker stands 0.9 m inside.
  assert.deepEqual(round(position), round([-3, -1.4 + EYE_HEIGHT_M, 3.1]));
  assert.deepEqual(round(lookAt), [0, -0.3, 0.5]);
  // Without a door, the walk starts at the middle of the front: inside the walls, or a metre beyond an unwalled floor.
  const walledNoDoor = { schema_version: 1, walls: [{ from: [0, 7000], to: [9000, 7000] }] } as IRoomGeometry;
  assert.deepEqual(round(tourEntrancePose(walledNoDoor, floor).position), [0, 0.2, 3.65]);
  assert.deepEqual(round(tourEntrancePose(null, floor).position), [0, 0.2, 5]);
});

test("look angles turn a camera that looks down -Z towards a point", () => {
  const ahead = lookAngles([0, 0, 0], [0, 0, -1]);
  assert.deepEqual(round([ahead.yaw, ahead.pitch]), [0, 0]);
  assert.equal(Number(lookAngles([0, 0, 0], [-1, 0, 0]).yaw.toFixed(4)), Number((Math.PI / 2).toFixed(4)));
  assert.ok(lookAngles([0, 1, 0], [0, 0, -1]).pitch < 0);
});
