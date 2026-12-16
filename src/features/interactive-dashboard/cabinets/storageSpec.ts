import type {
  StorageActuator,
  StorageCompartment,
  StorageSpec,
} from "../models/api.ts";
import type { Cabinet } from "./catalog.ts";
import { unitCount } from "./catalog.ts";
import {
  CABINET_BASE_MM,
  DOOR_FRONT_OPEN_DEG,
  DOOR_REAR_OPEN_DEG,
  PANEL_SLIDE_TRAVEL_MM,
  RACK_CHASSIS_WIDTH_MM,
  RACK_U_MM,
  TRAY_CLEARANCE_MM,
  TRAY_DECK_THICKNESS_MM,
  mm,
  trayTravelM,
  usableDepthMm,
} from "./dimensions.ts";
import { deviceById, type Mount } from "./rack.ts";

export const STORAGE_SPEC_SCHEMA_VERSION = 1;
export const MAX_STORAGE_COMPARTMENTS = 32;
export const MAX_STORAGE_ACTUATORS = 32;

export const NODE_DOOR_FRONT = "door_front";
export const NODE_DOOR_REAR = "door_rear";
export const NODE_PANEL_LEFT = "panel_left";
export const NODE_PANEL_RIGHT = "panel_right";

export const trayNodeName = (unit: number): string => `tray_U${unit}`;
export const railNodeName = (unit: number): string => `rail_U${unit}`;
export const trayCompartmentId = (unit: number): string => `tray_u${unit}`;

const roundMeters = (value: number): number =>
  Math.round(value * 1_000_000) / 1_000_000;

function defaultBayCompartments(model: Cabinet): StorageCompartment[] {
  const units = unitCount(model);
  const bayCount = 4;
  const bayUnits = Math.max(1, Math.floor(units / bayCount));
  const widthMm = Math.round(RACK_CHASSIS_WIDTH_MM);
  const depthMm = Math.max(50, Math.round(usableDepthMm(model.depthMm)));
  const compartments: StorageCompartment[] = [];

  for (let index = 0; index < bayCount; index++) {
    const startUnit = index * bayUnits;
    const heightUnits =
      index === bayCount - 1 ? Math.max(1, units - startUnit) : bayUnits;
    const surfaceYM = roundMeters(
      mm(CABINET_BASE_MM + startUnit * RACK_U_MM + TRAY_DECK_THICKNESS_MM),
    );
    compartments.push({
      id: `shelf_${index + 1}`,
      label: `Bay ${index + 1} (U${startUnit + 1}–U${startUnit + heightUnits})`,
      kind: "shelf",
      width_mm: widthMm,
      depth_mm: depthMm,
      height_mm: Math.max(
        20,
        Math.round(heightUnits * RACK_U_MM - TRAY_CLEARANCE_MM),
      ),
      attach_to_node: null,
      surface_origin_m: [0, surfaceYM, 0],
      door_nodes: [NODE_DOOR_FRONT],
    });
  }

  return compartments;
}

function cabinetShellActuators(
  coveredCompartmentIds: string[],
): StorageActuator[] {
  const panelTravelM = roundMeters(mm(PANEL_SLIDE_TRAVEL_MM));
  return [
    {
      node: NODE_DOOR_FRONT,
      kind: "hinge",
      axis: "y",
      open_angle_deg: DOOR_FRONT_OPEN_DEG,
      covers_compartments: coveredCompartmentIds,
    },
    {
      node: NODE_DOOR_REAR,
      kind: "hinge",
      axis: "y",
      open_angle_deg: DOOR_REAR_OPEN_DEG,
      covers_compartments: [],
    },
    {
      node: NODE_PANEL_LEFT,
      kind: "slide",
      axis: "x",
      travel_m: -panelTravelM,
      compartment_id: null,
    },
    {
      node: NODE_PANEL_RIGHT,
      kind: "slide",
      axis: "x",
      travel_m: panelTravelM,
      compartment_id: null,
    },
  ];
}

/**
 * Generate a backend-compatible v1 StorageSpec for a standalone cabinet preset.
 * Embedded into GLB `asset.extras.labmango_storage` during export so the backend extracts it on upload.
 */
export function buildCabinetStorageSpec(model: Cabinet): StorageSpec {
  const compartments = defaultBayCompartments(model);
  return {
    schema_version: STORAGE_SPEC_SCHEMA_VERSION,
    compartments,
    actuators: cabinetShellActuators(compartments.map((c) => c.id)),
  };
}

/**
 * Generate a backend-compatible v1 StorageSpec for an assembled rack with sliding trays and hinged doors.
 * Respects the backend v1 schema ceiling of 32 compartments and 32 actuators.
 */
export function buildRackStorageSpec(
  rack: Cabinet,
  layout: readonly Mount[],
): StorageSpec {
  const shellCount = 4;
  const maxTrayActuators = MAX_STORAGE_ACTUATORS - shellCount;
  const sorted = [...layout].sort((a, b) => a.unit - b.unit);
  const included = sorted.slice(
    0,
    Math.min(MAX_STORAGE_COMPARTMENTS, maxTrayActuators),
  );
  const widthMm = Math.round(RACK_CHASSIS_WIDTH_MM);
  const depthMm = Math.max(50, Math.round(usableDepthMm(rack.depthMm)));
  const travel = roundMeters(trayTravelM(rack.depthMm));

  if (included.length === 0) {
    return buildCabinetStorageSpec(rack);
  }

  const compartments: StorageCompartment[] = [];
  const trayActuators: StorageActuator[] = [];

  for (const mount of included) {
    const device = deviceById(mount.id);
    if (!device) continue;
    const id = trayCompartmentId(mount.unit);
    const node = trayNodeName(mount.unit);
    const label = `U${mount.unit} · ${device.name}`.slice(0, 80);
    compartments.push({
      id,
      label,
      kind: "tray",
      width_mm: widthMm,
      depth_mm: depthMm,
      height_mm: Math.max(
        20,
        Math.round(device.units * RACK_U_MM - TRAY_CLEARANCE_MM),
      ),
      attach_to_node: node,
      surface_origin_m: [
        0,
        roundMeters(mm(TRAY_DECK_THICKNESS_MM)),
        roundMeters(-mm(depthMm) / 2),
      ],
      door_nodes: [NODE_DOOR_FRONT],
    });
    trayActuators.push({
      node,
      kind: "slide",
      axis: "z",
      travel_m: travel,
      compartment_id: id,
    });
  }

  if (compartments.length === 0) {
    return buildCabinetStorageSpec(rack);
  }

  return {
    schema_version: STORAGE_SPEC_SCHEMA_VERSION,
    compartments,
    actuators: [
      ...cabinetShellActuators(compartments.map((c) => c.id)),
      ...trayActuators,
    ],
  };
}

const GLB_MAGIC = 0x46546c67;
const GLB_JSON_CHUNK = 0x4e4f534a;

/**
 * Merge extra fields into `asset.extras` of a GLB v2 binary buffer while preserving
 * the binary chunk and 4-byte chunk alignment required by the glTF 2.0 specification.
 */
export function injectGlbAssetExtras(
  buffer: ArrayBuffer,
  extras: Record<string, unknown>,
): ArrayBuffer {
  if (buffer.byteLength < 20) {
    throw new Error("Invalid GLB buffer.");
  }
  const view = new DataView(buffer);
  if (
    view.getUint32(0, true) !== GLB_MAGIC ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== buffer.byteLength
  ) {
    throw new Error("Expected a valid GLB v2 buffer.");
  }
  const jsonLength = view.getUint32(12, true);
  if (
    view.getUint32(16, true) !== GLB_JSON_CHUNK ||
    jsonLength % 4 !== 0 ||
    20 + jsonLength > buffer.byteLength
  ) {
    throw new Error("Invalid GLB JSON chunk.");
  }

  const jsonBytes = new Uint8Array(buffer, 20, jsonLength);
  const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as {
    asset?: { extras?: Record<string, unknown>; [key: string]: unknown };
    [key: string]: unknown;
  };
  parsed.asset = {
    ...(parsed.asset ?? { version: "2.0" }),
    extras: {
      ...(parsed.asset?.extras ?? {}),
      ...extras,
    },
  };

  const encoded = new TextEncoder().encode(JSON.stringify(parsed));
  const paddedLength = Math.ceil(encoded.byteLength / 4) * 4;
  const tail = new Uint8Array(buffer, 20 + jsonLength);
  const totalLength = 20 + paddedLength + tail.byteLength;

  const out = new ArrayBuffer(totalLength);
  const outView = new DataView(out);
  const outBytes = new Uint8Array(out);

  outView.setUint32(0, GLB_MAGIC, true);
  outView.setUint32(4, 2, true);
  outView.setUint32(8, totalLength, true);
  outView.setUint32(12, paddedLength, true);
  outView.setUint32(16, GLB_JSON_CHUNK, true);

  outBytes.set(encoded, 20);
  outBytes.fill(0x20, 20 + encoded.byteLength, 20 + paddedLength);
  outBytes.set(tail, 20 + paddedLength);

  return out;
}

/** Read `asset.extras` from a GLB v2 binary buffer, or return undefined when absent. */
export function readGlbAssetExtras(
  buffer: ArrayBuffer,
): Record<string, unknown> | undefined {
  if (buffer.byteLength < 20) return undefined;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== GLB_MAGIC || view.getUint32(4, true) !== 2) {
    return undefined;
  }
  const jsonLength = view.getUint32(12, true);
  if (
    view.getUint32(16, true) !== GLB_JSON_CHUNK ||
    jsonLength % 4 !== 0 ||
    20 + jsonLength > buffer.byteLength
  ) {
    return undefined;
  }
  const parsed = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)),
  ) as { asset?: { extras?: Record<string, unknown> } };
  const extras = parsed.asset?.extras;
  return extras && typeof extras === "object" ? extras : undefined;
}
