/**
 * Pure geometry, snapping, clamping, warning detection, and actuator state logic for 3D storage cabinets & shelves.
 * Mirrors backend `surface_geometry.py` (front-left origin in mm, clockwise yaw around +Y).
 */

import type { StorageActuator, StorageCompartment } from "../models/api.ts";

export interface StoragePosition {
  x_mm: number;
  y_mm: number;
  rotation_deg: number;
}

export interface StorageFootprint {
  width: number;
  depth: number;
}

export interface StorageLayoutItem {
  equipment_id: number;
  assignment_id: number;
  sku: string;
  name: string;
  category: string | null;
  visual_model_id: number | null;
  compartment_id: string | null;
  footprint_mm: StorageFootprint;
  height_mm: number | null;
  /** Where the drawn size comes from: the device's own record, a typical size for its category, or the generic default. */
  dimensions_source?: { value: string; label: string };
  position: StoragePosition | null;
  is_out_of_bounds: boolean;
}

/** A note to show next to a size that was not recorded for the device, or null when it was. */
export function estimatedSizeNote(source: { value: string; label: string } | undefined, category: string | null): string | null {
  // Recorded on the asset, or the manufacturer's published size for its product model: not an estimate.
  if (!source || source.value === "recorded" || source.value === "product_model") return null;
  return source.value === "category_typical"
    ? `Estimated · typical ${category ?? "device"} size; no dimensions recorded`
    : "Estimated · no dimensions recorded";
}

export interface StorageLayoutWarning {
  code: "overlap" | "height_exceeded" | "orphaned_compartment" | string;
  equipment_ids: number[];
}

export interface StationStorageLayoutData {
  station_id: number;
  version: number;
  revision: string;
  visual_model_id: number | null;
  spec_source: "visual_model" | "fallback" | string;
  compartments: StorageCompartment[];
  actuators: StorageActuator[];
  items: StorageLayoutItem[];
  visual_models?: import("../models/resolve.ts").VisualModelSource[];
  warnings: StorageLayoutWarning[];
  updated_at: string | null;
  updated_by: { id: number; name: string } | null;
  can_edit: boolean;
}

const EPSILON_MM = 1e-6;
export const SNAP_MM = 10;

export function normalizeRotationDeg(deg: number): number {
  const rounded = Math.round(deg) % 360;
  return rounded < 0 ? rounded + 360 : rounded;
}

export function rotatedRadii(footprint: StorageFootprint, rotationDeg: number): [number, number] {
  const rad = (rotationDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  return [(c * footprint.width + s * footprint.depth) / 2, (s * footprint.width + c * footprint.depth) / 2];
}

export function fitsCompartment(
  compartment: Pick<StorageCompartment, "width_mm" | "depth_mm">,
  footprint: StorageFootprint,
  position: StoragePosition,
): boolean {
  const [rx, ry] = rotatedRadii(footprint, position.rotation_deg);
  return (
    rx - EPSILON_MM <= position.x_mm &&
    position.x_mm <= compartment.width_mm - rx + EPSILON_MM &&
    ry - EPSILON_MM <= position.y_mm &&
    position.y_mm <= compartment.depth_mm - ry + EPSILON_MM
  );
}

/** Clamp a candidate position inside a compartment's interior, optionally snapping to a mm grid. */
export function clampPositionToCompartment(
  position: StoragePosition,
  footprint: StorageFootprint,
  compartment: Pick<StorageCompartment, "width_mm" | "depth_mm">,
  snapMm: number = SNAP_MM,
): StoragePosition {
  const rotation_deg = normalizeRotationDeg(position.rotation_deg);
  const [rx, ry] = rotatedRadii(footprint, rotation_deg);
  const minX = Math.ceil(rx - EPSILON_MM);
  const maxX = Math.floor(compartment.width_mm - rx + EPSILON_MM);
  const minY = Math.ceil(ry - EPSILON_MM);
  const maxY = Math.floor(compartment.depth_mm - ry + EPSILON_MM);
  const snap = (v: number) => (snapMm > 0 ? Math.round(v / snapMm) * snapMm : Math.round(v));
  const clampedX = minX <= maxX ? Math.min(maxX, Math.max(minX, snap(position.x_mm))) : Math.round(compartment.width_mm / 2);
  const clampedY = minY <= maxY ? Math.min(maxY, Math.max(minY, snap(position.y_mm))) : Math.round(compartment.depth_mm / 2);
  return { x_mm: clampedX, y_mm: clampedY, rotation_deg };
}

/**
 * Convert a compartment-local position in mm (front-left origin: x -> +X right, y -> -Z rear)
 * into local 3D metres relative to the compartment's parent node (`attach_to_node` or cabinet root).
 */
export function mmToCompartmentLocal(
  position: Pick<StoragePosition, "x_mm" | "y_mm">,
  compartment: Pick<StorageCompartment, "width_mm" | "depth_mm" | "surface_origin_m">,
): [number, number, number] {
  const [ox, oy, oz] = compartment.surface_origin_m;
  const x = ox + (position.x_mm - compartment.width_mm / 2) / 1000;
  const z = oz + (compartment.depth_mm / 2 - position.y_mm) / 1000;
  return [x, oy, z];
}

/** Inverse of `mmToCompartmentLocal`: convert 3D local (x, z) metres back to compartment mm coordinates. */
export function compartmentLocalToMm(
  localX: number,
  localZ: number,
  compartment: Pick<StorageCompartment, "width_mm" | "depth_mm" | "surface_origin_m">,
): { x_mm: number; y_mm: number } {
  const [ox, , oz] = compartment.surface_origin_m;
  const x_mm = (localX - ox) * 1000 + compartment.width_mm / 2;
  const y_mm = compartment.depth_mm / 2 - (localZ - oz) * 1000;
  return { x_mm, y_mm };
}

type Rect = {
  cx: number;
  cy: number;
  axes: [[number, number], [number, number]];
  radii: [number, number];
};

function makeRect(pos: StoragePosition, fp: StorageFootprint): Rect {
  const rad = (pos.rotation_deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    cx: pos.x_mm,
    cy: pos.y_mm,
    axes: [
      [c, -s],
      [s, c],
    ],
    radii: [fp.width / 2, fp.depth / 2],
  };
}

function projectRadius(rect: Rect, ax: number, ay: number): number {
  return (
    Math.abs(ax * rect.axes[0][0] + ay * rect.axes[0][1]) * rect.radii[0] +
    Math.abs(ax * rect.axes[1][0] + ay * rect.axes[1][1]) * rect.radii[1]
  );
}

export function rectanglesOverlap(a: Rect, b: Rect): boolean {
  const dx = a.cx - b.cx;
  const dy = a.cy - b.cy;
  for (const [ax, ay] of [...a.axes, ...b.axes]) {
    const reach = projectRadius(a, ax, ay) + projectRadius(b, ax, ay);
    if (Math.abs(dx * ax + dy * ay) >= reach - EPSILON_MM) return false;
  }
  return true;
}

/** Real-time warning computation while editing before saving to backend. */
export function computeLocalStorageWarnings(
  items: readonly StorageLayoutItem[],
  compartments: readonly StorageCompartment[],
): StorageLayoutWarning[] {
  const byId = new Map(compartments.map((c) => [c.id, c]));
  const warnings: StorageLayoutWarning[] = [];
  const placed = new Map<string, Array<{ id: number; rect: Rect }>>();

  for (const item of items) {
    if (!item.compartment_id) continue;
    const comp = byId.get(item.compartment_id);
    if (!comp) {
      warnings.push({ code: "orphaned_compartment", equipment_ids: [item.equipment_id] });
      continue;
    }
    if (item.height_mm != null && item.height_mm > comp.height_mm) {
      warnings.push({ code: "height_exceeded", equipment_ids: [item.equipment_id] });
    }
    if (item.position) {
      const list = placed.get(item.compartment_id) ?? [];
      list.push({ id: item.equipment_id, rect: makeRect(item.position, item.footprint_mm) });
      placed.set(item.compartment_id, list);
    }
  }
  for (const group of placed.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        if (rectanglesOverlap(group[i].rect, group[j].rect)) {
          warnings.push({ code: "overlap", equipment_ids: [group[i].id, group[j].id] });
        }
      }
    }
  }
  return warnings;
}

/** Find a clean non-overlapping spot inside a compartment (or center fallback) for newly placed items. */
export function autoPlaceInCompartment(
  items: readonly StorageLayoutItem[],
  targetEquipmentId: number,
  footprint: StorageFootprint,
  compartment: StorageCompartment,
): StoragePosition {
  const existing = items
    .filter((item) => item.equipment_id !== targetEquipmentId && item.compartment_id === compartment.id && item.position)
    .map((item) => makeRect(item.position!, item.footprint_mm));

  const tryRotations = [0, 90];
  const step = 20;
  for (const rotation_deg of tryRotations) {
    const [rx, ry] = rotatedRadii(footprint, rotation_deg);
    const minX = Math.ceil(rx + 10 - EPSILON_MM);
    const maxX = Math.floor(compartment.width_mm - rx - 10 + EPSILON_MM);
    const minY = Math.ceil(ry + 10 - EPSILON_MM);
    const maxY = Math.floor(compartment.depth_mm - ry - 10 + EPSILON_MM);
    if (minX > maxX || minY > maxY) continue;
    for (let y = minY; y <= maxY; y += step) {
      for (let x = minX; x <= maxX; x += step) {
        const candidate: StoragePosition = { x_mm: x, y_mm: y, rotation_deg };
        if (!fitsCompartment(compartment, footprint, candidate)) continue;
        const rect = makeRect(candidate, footprint);
        if (existing.every((other) => !rectanglesOverlap(rect, other))) {
          return candidate;
        }
      }
    }
  }
  return clampPositionToCompartment(
    { x_mm: compartment.width_mm / 2, y_mm: compartment.depth_mm / 2, rotation_deg: 0 },
    footprint,
    compartment,
    1,
  );
}

/**
 * Compute deterministic fallback position for items assigned to a compartment without saved (x_mm, y_mm).
 */
export function resolveItemPosition(
  item: Pick<StorageLayoutItem, "equipment_id" | "footprint_mm" | "position">,
  compartmentItems: readonly Pick<StorageLayoutItem, "equipment_id" | "position">[],
  compartment: StorageCompartment,
): StoragePosition {
  if (item.position) return item.position;
  const unpositioned = compartmentItems.filter((i) => !i.position);
  const index = Math.max(0, unpositioned.findIndex((i) => i.equipment_id === item.equipment_id));
  const count = Math.max(1, unpositioned.length);
  const cols = Math.min(count, Math.max(1, Math.ceil(Math.sqrt((count * compartment.width_mm) / compartment.depth_mm))));
  const rows = Math.max(1, Math.ceil(count / cols));
  const col = index % cols;
  const row = Math.floor(index / cols);
  const x = ((col + 0.5) * compartment.width_mm) / cols;
  const y = ((row + 0.5) * compartment.depth_mm) / rows;
  return clampPositionToCompartment({ x_mm: x, y_mm: y, rotation_deg: 0 }, item.footprint_mm, compartment, 1);
}

/** A slide under the one-drawer-at-a-time interlock (all slides unless the spec frees one). */
const interlocked = (act: StorageActuator | undefined) => act?.kind === "slide" && act.exclusive !== false;

/** The part and every part grouped with it (both monitor carriages), which open and close together. */
function groupOf(node: string, actuators: readonly StorageActuator[]): string[] {
  const group = actuators.find((a) => a.node === node)?.group;
  return group ? actuators.filter((a) => a.group === group).map((a) => a.node) : [node];
}

/** Open `nodes` and what they require, closing other interlocked drawers first when one of them is. */
function openParts(
  next: Set<string>, nodes: readonly string[], actuators: readonly StorageActuator[], exclusiveDrawers: boolean,
) {
  const opening = [...new Set(nodes.flatMap((node) => groupOf(node, actuators)).flatMap((node) => requirementsOf(node, actuators)))];
  if (exclusiveDrawers && opening.some((node) => interlocked(actuators.find((a) => a.node === node)))) {
    for (const act of actuators) {
      if (interlocked(act) && !opening.includes(act.node) && next.has(act.node)) {
        closeWithDependants(next, act.node, actuators);
      }
    }
  }
  for (const node of opening) next.add(node);
  openLinked(next, actuators);
}

/**
 * Toggle a drawer or door actuator.
 * When `exclusiveDrawers` is true (anti-tip default), opening a slide drawer closes any other slide drawers
 * while leaving hinged doors untouched. A slide the spec marks `exclusive: false` (a keyboard tray, a monitor
 * carriage) neither closes others nor is closed by them. Grouped parts open and close together.
 */
export function toggleActuatorSet(
  currentOpen: ReadonlySet<string>,
  nodeName: string,
  actuators: readonly StorageActuator[],
  exclusiveDrawers: boolean = true,
): Set<string> {
  const next = new Set(currentOpen);
  const clicked = actuators.find((a) => a.node === nodeName);
  if (!clicked) return next;
  // A linked part never moves on its own: clicking it (a monitor's tilt plate) works its carriage.
  if (clicked.linked && clicked.requires?.length) return toggleActuatorSet(currentOpen, clicked.requires[0], actuators, exclusiveDrawers);
  if (next.has(nodeName)) {
    for (const node of groupOf(nodeName, actuators)) closeWithDependants(next, node, actuators);
    return next;
  }
  // Opening a part opens what it requires first (a KVM screen pulls its drawer out).
  openParts(next, [nodeName], actuators, exclusiveDrawers);
  return next;
}

/** Open each linked part whose requirements are all open (a monitor stands up once its carriage is out). */
function openLinked(open: Set<string>, actuators: readonly StorageActuator[]) {
  for (let changed = true; changed;) {
    changed = false;
    for (const act of actuators) {
      if (act.linked && !open.has(act.node) && act.requires?.length && act.requires.every((node) => open.has(node))) {
        open.add(act.node);
        changed = true;
      }
    }
  }
}

/** `node` and everything it requires, requirements first (storage_spec v2 `requires`; cycles are ignored). */
export function requirementsOf(node: string, actuators: readonly StorageActuator[]): string[] {
  const order: string[] = [];
  const visit = (current: string, seen: ReadonlySet<string>) => {
    if (seen.has(current) || order.includes(current)) return;
    const act = actuators.find((a) => a.node === current);
    for (const needed of act?.requires ?? []) visit(needed, new Set([...seen, current]));
    order.push(current);
  };
  visit(node, new Set());
  return order;
}

/** Close `node` and every open part that needs it. */
function closeWithDependants(open: Set<string>, node: string, actuators: readonly StorageActuator[]) {
  open.delete(node);
  for (const act of actuators) {
    if (open.has(act.node) && act.requires?.includes(node)) closeWithDependants(open, act.node, actuators);
  }
}

/** Open whatever drawer or hinged/folding doors are needed to expose `compartment`. */
export function openActuatorsForCompartment(
  currentOpen: ReadonlySet<string>,
  compartment: StorageCompartment,
  actuators: readonly StorageActuator[],
  exclusiveDrawers: boolean = true,
): Set<string> {
  const next = new Set(currentOpen);
  // Open doors through openParts too so grouped/linked bi-fold leaves and folding lids open together.
  if (compartment.door_nodes.length > 0) {
    openParts(next, compartment.door_nodes, actuators, exclusiveDrawers);
  }
  // A compartment on a part that needs another open first (a monitor on its carriage's tilt plate) opens both.
  if (compartment.attach_to_node) openParts(next, [compartment.attach_to_node], actuators, exclusiveDrawers);
  return next;
}

/** Ordered non-zero hinge stop angles (in degrees) for an actuator, ending with `open_angle_deg`. */
export function actuatorStopAngles(act: StorageActuator): number[] {
  if (act.kind !== "hinge" || !act.open_angle_deg) return [];
  const raw = [...(act.snap_deg ?? []), act.open_angle_deg].filter((a) => Number.isFinite(a) && a !== 0);
  const unique = [...new Set(raw.map((a) => Math.round(a * 100) / 100))];
  return unique.sort((a, b) => Math.abs(a) - Math.abs(b));
}

/** Target hinge angle in degrees for an actuator, respecting optional snap-angle overrides. */
export function resolveTargetAngleDeg(
  act: StorageActuator,
  openNodes: ReadonlySet<string>,
  angleOverrides?: ReadonlyMap<string, number>,
): number {
  if (act.kind !== "hinge" || !openNodes.has(act.node)) return 0;
  const override = angleOverrides?.get(act.node);
  return override !== undefined && Number.isFinite(override) ? override : (act.open_angle_deg ?? 0);
}

/**
 * Set a hinge actuator (and its group mates, preserving each mate's own opening direction sign)
 * to a specific angle in degrees (`0` closes the actuator and its dependants).
 */
export function setActuatorAngle(
  currentOpen: ReadonlySet<string>,
  currentAngles: ReadonlyMap<string, number>,
  nodeName: string,
  angleDeg: number,
  actuators: readonly StorageActuator[],
  exclusiveDrawers: boolean = true,
): { open: Set<string>; angles: Map<string, number> } {
  const act = actuators.find((a) => a.node === nodeName);
  const nextOpen = new Set(currentOpen);
  const nextAngles = new Map(currentAngles);
  if (!act) return { open: nextOpen, angles: nextAngles };
  const mates = groupOf(nodeName, actuators);
  if (angleDeg === 0) {
    for (const node of mates) {
      closeWithDependants(nextOpen, node, actuators);
      nextAngles.delete(node);
    }
    return { open: nextOpen, angles: nextAngles };
  }
  openParts(nextOpen, [nodeName], actuators, exclusiveDrawers);
  const absAngle = Math.abs(angleDeg);
  for (const node of mates) {
    const mate = actuators.find((a) => a.node === node);
    if (!mate || mate.kind !== "hinge" || !mate.open_angle_deg) continue;
    const sign = mate.open_angle_deg >= 0 ? 1 : -1;
    const clamped = Math.min(absAngle, Math.abs(mate.open_angle_deg));
    nextAngles.set(node, sign * clamped);
  }
  return { open: nextOpen, angles: nextAngles };
}

/** Human-friendly label for an actuator node name in inspector controls. */
export function formatActuatorLabel(
  act: StorageActuator,
  compartmentById?: ReadonlyMap<string, StorageCompartment>,
): string {
  if (act.compartment_id && compartmentById?.has(act.compartment_id)) {
    return compartmentById.get(act.compartment_id)!.label;
  }
  const clean = act.node.replace(/[_-]+/g, " ").trim();
  return clean ? clean[0].toUpperCase() + clean.slice(1) : act.node;
}

