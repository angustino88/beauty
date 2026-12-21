import assert from "node:assert/strict";
import { test } from "node:test";
import type { StorageActuator } from "../models/api.ts";
import { checkRackMotion, rackMovingParts, railPartId, toggleRackPart } from "./rackMotion.ts";

const actuators: StorageActuator[] = [
  { node: "door_front", kind: "hinge", axis: "y", open_angle_deg: -110 },
  { node: "door_rear_left", kind: "hinge", axis: "y", open_angle_deg: 110 },
  { node: "door_rear_right", kind: "hinge", axis: "y", open_angle_deg: -110 },
  { node: "drawer_1", kind: "slide", axis: "z", travel_m: 0.3 },
];
const items = [
  { equipment_id: 1, name: "Server A", sku: "S-A", rack_face: "front" },
  { equipment_id: 2, name: "", sku: "S-B", rack_face: "front" },
  { equipment_id: 3, name: "PDU", sku: "P", rack_face: "rear" },
];
const parts = rackMovingParts(actuators, items);

test("rackMovingParts finds shell doors and one rail per device", () => {
  assert.deepEqual(
    parts.map((part) => [part.id, part.kind, part.face, part.label]),
    [
      ["door_front", "door", "front", "Front door"],
      ["door_rear_left", "door", "rear", "Rear left door"],
      ["door_rear_right", "door", "rear", "Rear right door"],
      ["rail:1", "rail", "front", "Server A"],
      ["rail:2", "rail", "front", "S-B"],
      ["rail:3", "rail", "rear", "PDU"],
    ],
  );
});

test("a device can't slide out behind a closed door", () => {
  const check = checkRackMotion(railPartId(1), new Set(), parts);
  assert.deepEqual(check, { ok: false, reason: "Open the front door first." });
  assert.equal(checkRackMotion(railPartId(1), new Set(["door_front"]), parts).ok, true);
  // Split rear doors: both leaves must be open.
  const rear = checkRackMotion(railPartId(3), new Set(["door_rear_left"]), parts);
  assert.deepEqual(rear, { ok: false, reason: "Open the rear right door first." });
});

test("a door can't close while a device in front of it is out", () => {
  const open = new Set(["door_front", railPartId(1)]);
  assert.deepEqual(checkRackMotion("door_front", open, parts), {
    ok: false,
    reason: "Slide Server A back in before closing the front door.",
  });
  // The rear door does not care about front devices.
  assert.equal(checkRackMotion("door_rear_left", new Set(["door_rear_left", railPartId(1)]), parts).ok, true);
});

test("only one device per rail pair is out at a time", () => {
  const open = new Set(["door_front", railPartId(1)]);
  assert.deepEqual(checkRackMotion(railPartId(2), open, parts), {
    ok: false,
    reason: "Slide Server A back in first: only one device per rail pair can be out.",
  });
});

test("every move can be undone and blocked toggles change nothing", () => {
  let open: ReadonlySet<string> = new Set();
  const blocked = toggleRackPart(railPartId(1), open, parts);
  assert.equal(blocked.open, open);
  assert.equal(blocked.check.ok, false);
  open = toggleRackPart("door_front", open, parts).open;
  open = toggleRackPart(railPartId(1), open, parts).open;
  assert.deepEqual([...open], ["door_front", "rail:1"]);
  open = toggleRackPart(railPartId(1), open, parts).open;
  open = toggleRackPart("door_front", open, parts).open;
  assert.equal(open.size, 0);
  assert.equal(checkRackMotion("drawer_1", open, parts).ok, false);
});

test("rackMovingParts recognizes generalized doors and bi-fold leaf_1 without linked inner leaves", () => {
  const bifoldRack: StorageActuator[] = [
    { node: "rear_left_door", kind: "hinge", axis: "y", open_angle_deg: -110 },
    { node: "left_leaf_1", kind: "hinge", axis: "y", open_angle_deg: -115 },
    { node: "left_leaf_2", kind: "hinge", axis: "y", open_angle_deg: 115, requires: ["left_leaf_1"], linked: true },
  ];
  const found = rackMovingParts(bifoldRack, []);
  assert.deepEqual(
    found.map((p) => [p.id, p.kind, p.face]),
    [
      ["rear_left_door", "door", "rear"],
      ["left_leaf_1", "door", "front"],
    ],
  );
});

