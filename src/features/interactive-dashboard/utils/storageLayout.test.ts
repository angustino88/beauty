import assert from "node:assert/strict";
import test from "node:test";
import {
  requirementsOf,
  autoPlaceInCompartment,
  clampPositionToCompartment,
  compartmentLocalToMm,
  computeLocalStorageWarnings,
  fitsCompartment,
  mmToCompartmentLocal,
  openActuatorsForCompartment,
  toggleActuatorSet,
  type StorageLayoutItem,
} from "./storageLayout.ts";
import type { StorageActuator, StorageCompartment } from "../models/api.ts";

const drawer1: StorageCompartment = {
  id: "drawer_1",
  label: "Drawer 1",
  kind: "drawer",
  width_mm: 846,
  depth_mm: 486,
  height_mm: 220,
  attach_to_node: "drawer_1",
  surface_origin_m: [0, 0.012, -0.004],
  door_nodes: [],
};

const shelf3: StorageCompartment = {
  id: "shelf_3",
  label: "Upper Shelf 3",
  kind: "shelf",
  width_mm: 930,
  depth_mm: 430,
  height_mm: 275,
  attach_to_node: null,
  surface_origin_m: [0, 1.042, 0.005],
  door_nodes: ["door_upper_left", "door_upper_right"],
};

const actuators: StorageActuator[] = [
  { node: "drawer_1", kind: "slide", axis: "z", travel_m: 0.38, compartment_id: "drawer_1" },
  { node: "drawer_2", kind: "slide", axis: "z", travel_m: 0.38, compartment_id: "drawer_2" },
  { node: "door_upper_left", kind: "hinge", axis: "y", open_angle_deg: -108, covers_compartments: ["shelf_3"] },
  { node: "door_upper_right", kind: "hinge", axis: "y", open_angle_deg: 108, covers_compartments: ["shelf_3"] },
];

test("mmToCompartmentLocal and compartmentLocalToMm round-trip with front-left origin", () => {
  const [lx, ly, lz] = mmToCompartmentLocal({ x_mm: 200, y_mm: 100 }, drawer1);
  assert.equal(ly, 0.012);
  // x=200mm on 846mm wide drawer is left of center (-0.223 m)
  assert.ok(Math.abs(lx - -0.223) < 1e-6);
  // y=100mm (near front +Z) on 486mm deep drawer -> oz + (243 - 100)/1000 = +0.139 m
  assert.ok(Math.abs(lz - 0.139) < 1e-6);
  const back = compartmentLocalToMm(lx, lz, drawer1);
  assert.ok(Math.abs(back.x_mm - 200) < 1e-6);
  assert.ok(Math.abs(back.y_mm - 100) < 1e-6);
});

test("clampPositionToCompartment respects rotated footprints", () => {
  const fp = { width: 240, depth: 120 };
  const clamped = clampPositionToCompartment({ x_mm: 10, y_mm: 10, rotation_deg: 90 }, fp, drawer1, 10);
  // At 90 deg, x_radius = 60, y_radius = 120.
  assert.equal(clamped.x_mm, 60);
  assert.equal(clamped.y_mm, 120);
  assert.equal(fitsCompartment(drawer1, fp, clamped), true);
});

test("computeLocalStorageWarnings detects overlaps, tall items, and orphaned compartments", () => {
  const items: StorageLayoutItem[] = [
    {
      equipment_id: 1,
      assignment_id: 10,
      sku: "DEV-1",
      name: "Tall Scope",
      category: "Oscilloscope",
      visual_model_id: null,
      compartment_id: "drawer_1",
      footprint_mm: { width: 240, depth: 120 },
      height_mm: 260,
      position: { x_mm: 200, y_mm: 200, rotation_deg: 0 },
      is_out_of_bounds: false,
    },
    {
      equipment_id: 2,
      assignment_id: 11,
      sku: "DEV-2",
      name: "VN1640A",
      category: "Debugging",
      visual_model_id: null,
      compartment_id: "drawer_1",
      footprint_mm: { width: 160, depth: 100 },
      height_mm: 50,
      position: { x_mm: 260, y_mm: 200, rotation_deg: 0 },
      is_out_of_bounds: false,
    },
    {
      equipment_id: 3,
      assignment_id: 12,
      sku: "DEV-3",
      name: "Orphaned",
      category: null,
      visual_model_id: null,
      compartment_id: "removed_bin",
      footprint_mm: { width: 160, depth: 100 },
      height_mm: null,
      position: null,
      is_out_of_bounds: true,
    },
  ];
  const warnings = computeLocalStorageWarnings(items, [drawer1, shelf3]);
  assert.deepEqual(warnings, [
    { code: "height_exceeded", equipment_ids: [1] },
    { code: "orphaned_compartment", equipment_ids: [3] },
    { code: "overlap", equipment_ids: [1, 2] },
  ]);
});

test("autoPlaceInCompartment finds a free non-overlapping slot", () => {
  const occupied: StorageLayoutItem = {
    equipment_id: 1,
    assignment_id: 10,
    sku: "DEV-1",
    name: "First",
    category: null,
    visual_model_id: null,
    compartment_id: "drawer_1",
    footprint_mm: { width: 200, depth: 150 },
    height_mm: 60,
    position: { x_mm: 110, y_mm: 85, rotation_deg: 0 },
    is_out_of_bounds: false,
  };
  const spot = autoPlaceInCompartment([occupied], 2, { width: 200, depth: 150 }, drawer1);
  assert.equal(fitsCompartment(drawer1, { width: 200, depth: 150 }, spot), true);
  const warnings = computeLocalStorageWarnings(
    [
      occupied,
      { ...occupied, equipment_id: 2, assignment_id: 11, position: spot },
    ],
    [drawer1],
  );
  assert.equal(warnings.length, 0);
});

test("toggleActuatorSet enforces anti-tip single-drawer mode while doors open independently", () => {
  const s1 = toggleActuatorSet(new Set(), "drawer_1", actuators, true);
  assert.deepEqual([...s1], ["drawer_1"]);
  const s2 = toggleActuatorSet(s1, "door_upper_left", actuators, true);
  assert.deepEqual([...s2].sort(), ["door_upper_left", "drawer_1"]);
  const s3 = toggleActuatorSet(s2, "drawer_2", actuators, true);
  assert.deepEqual([...s3].sort(), ["door_upper_left", "drawer_2"]);
  const s4 = openActuatorsForCompartment(new Set(["drawer_1"]), shelf3, actuators, true);
  assert.deepEqual([...s4].sort(), ["door_upper_left", "door_upper_right", "drawer_1"]);
});

test("storage_spec v2: opening a part opens what it requires, closing it closes what needs it", () => {
  const actuators = [
    { node: "drawer", kind: "slide" as const, axis: "z" as const, travel_m: 0.4 },
    { node: "other_drawer", kind: "slide" as const, axis: "z" as const, travel_m: 0.4 },
    { node: "screen", kind: "hinge" as const, axis: "x" as const, open_angle_deg: -100, requires: ["drawer"] },
    { node: "panel_left", kind: "detach" as const, axis: "x" as const, travel_m: -0.35 },
  ];
  assert.deepEqual(requirementsOf("screen", actuators), ["drawer", "screen"]);
  const opened = toggleActuatorSet(new Set(["other_drawer"]), "screen", actuators, true);
  // The drawer comes out first; the other drawer goes back in (one drawer at a time).
  assert.deepEqual([...opened].sort(), ["drawer", "screen"]);
  const closed = toggleActuatorSet(opened, "drawer", actuators, true);
  assert.deepEqual([...closed], []);
  // Opening another drawer pushes this one in, and the screen with it.
  assert.deepEqual([...toggleActuatorSet(opened, "other_drawer", actuators, true)], ["other_drawer"]);
  // A side panel lifts off on its own.
  assert.deepEqual([...toggleActuatorSet(new Set(), "panel_left", actuators, false)], ["panel_left"]);
  // A cycle does not loop.
  const cyclic = [
    { node: "a", kind: "hinge" as const, axis: "y" as const, open_angle_deg: 90, requires: ["b"] },
    { node: "b", kind: "hinge" as const, axis: "y" as const, open_angle_deg: 90, requires: ["a"] },
  ];
  assert.deepEqual(requirementsOf("a", cyclic), ["b", "a"]);
});

test("a linked monitor stands up as its carriage slides out and folds as it slides in", () => {
  const actuators: StorageActuator[] = [
    { node: "carriage", kind: "slide", axis: "z", travel_m: 0.25, compartment_id: "monitor" },
    { node: "keyboard", kind: "slide", axis: "z", travel_m: 0.27, compartment_id: null },
    { node: "carriage_screen", kind: "hinge", axis: "x", open_angle_deg: 90, requires: ["carriage"], linked: true },
  ];
  const out = toggleActuatorSet(new Set(["keyboard"]), "carriage", actuators, false);
  assert.deepEqual([...out].sort(), ["carriage", "carriage_screen", "keyboard"]);
  assert.deepEqual([...toggleActuatorSet(out, "carriage", actuators, false)], ["keyboard"]);
  const monitor: StorageCompartment = {
    id: "monitor", label: "Monitor", kind: "tray", width_mm: 600, depth_mm: 250, height_mm: 400,
    attach_to_node: "carriage_screen", surface_origin_m: [0, -0.2, 0.125], door_nodes: [],
  };
  assert.deepEqual([...openActuatorsForCompartment(new Set(), monitor, actuators, true)].sort(), ["carriage", "carriage_screen"]);
});

test("both monitor carriages slide out together and stay out with the keyboard tray", () => {
  const actuators: StorageActuator[] = [
    { node: "tray", kind: "slide", axis: "z", travel_m: 0.45, compartment_id: null },
    { node: "keyboard", kind: "slide", axis: "z", travel_m: 0.27, compartment_id: null, exclusive: false },
    { node: "left", kind: "slide", axis: "z", travel_m: 0.25, compartment_id: null, group: "monitors", exclusive: false },
    { node: "right", kind: "slide", axis: "z", travel_m: 0.25, compartment_id: null, group: "monitors", exclusive: false },
    { node: "left_screen", kind: "hinge", axis: "x", open_angle_deg: 90, requires: ["left"], linked: true },
    { node: "right_screen", kind: "hinge", axis: "x", open_angle_deg: 90, requires: ["right"], linked: true },
  ];
  const sorted = (set: Set<string>) => [...set].sort();
  const monitors = toggleActuatorSet(new Set(["keyboard", "tray"]), "right", actuators, true);
  assert.deepEqual(sorted(monitors), ["keyboard", "left", "left_screen", "right", "right_screen", "tray"]);
  // An interlocked tray still closes other interlocked trays, but not the keyboard or the monitors.
  const withoutTray = new Set([...monitors].filter((node) => node !== "tray"));
  assert.deepEqual(sorted(toggleActuatorSet(withoutTray, "tray", actuators, true)),
    ["keyboard", "left", "left_screen", "right", "right_screen", "tray"]);
  assert.deepEqual(sorted(toggleActuatorSet(new Set(["left", "left_screen", "right", "right_screen"]), "keyboard", actuators, true)),
    ["keyboard", "left", "left_screen", "right", "right_screen"]);
  // Pushing either carriage in, or clicking either monitor's tilt plate, folds and slides in both.
  assert.deepEqual(sorted(toggleActuatorSet(monitors, "left", actuators, true)), ["keyboard", "tray"]);
  assert.deepEqual(sorted(toggleActuatorSet(monitors, "right_screen", actuators, true)), ["keyboard", "tray"]);
  assert.deepEqual(sorted(toggleActuatorSet(new Set(), "left_screen", actuators, true)), ["left", "left_screen", "right", "right_screen"]);
});

test("openActuatorsForCompartment opens grouped bi-fold doors and supports snap_deg angles", async () => {
  const { actuatorStopAngles, resolveTargetAngleDeg, setActuatorAngle, formatActuatorLabel } = await import("./storageLayout.ts");
  const bifoldActs: StorageActuator[] = [
    { node: "left_leaf_1", kind: "hinge", axis: "y", open_angle_deg: -115, snap_deg: [-45, -90, -115], group: "bifold" },
    { node: "left_leaf_2", kind: "hinge", axis: "y", open_angle_deg: 115, requires: ["left_leaf_1"], linked: true },
    { node: "right_leaf_1", kind: "hinge", axis: "y", open_angle_deg: 115, snap_deg: [45, 90, 115], group: "bifold" },
    { node: "right_leaf_2", kind: "hinge", axis: "y", open_angle_deg: -115, requires: ["right_leaf_1"], linked: true },
  ];
  const comp: StorageCompartment = {
    id: "bay", label: "Main bay", kind: "shelf", width_mm: 900, depth_mm: 500, height_mm: 400,
    attach_to_node: null, surface_origin_m: [0, 0.5, 0], door_nodes: ["left_leaf_1"],
  };
  const opened = openActuatorsForCompartment(new Set(), comp, bifoldActs, false);
  assert.deepEqual([...opened].sort(), ["left_leaf_1", "left_leaf_2", "right_leaf_1", "right_leaf_2"]);
  assert.deepEqual(actuatorStopAngles(bifoldActs[0]), [-45, -90, -115]);
  const angled = setActuatorAngle(new Set(), new Map(), "left_leaf_1", -90, bifoldActs, false);
  assert.equal(resolveTargetAngleDeg(bifoldActs[0], angled.open, angled.angles), -90);
  assert.equal(resolveTargetAngleDeg(bifoldActs[2], angled.open, angled.angles), 90);
  const closed = setActuatorAngle(angled.open, angled.angles, "left_leaf_1", 0, bifoldActs, false);
  assert.equal(closed.open.size, 0);
  assert.equal(closed.angles.size, 0);
  assert.equal(formatActuatorLabel(bifoldActs[0]), "Left leaf 1");
});

