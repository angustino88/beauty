import { findModel, unitCount, type Cabinet, type Panel } from "./catalog.ts";
import { usableDepthMm } from "./dimensions.ts";
import { labDevices, type LabDevice } from "./embedded.ts";

/**
 * Visual-only rack device presets and visual template layout helpers.
 * U height, power, weight, and ports come from the backend's equipment and product-model data.
 * Live rack mounting stays with RackInspector and the backend placement API.
 */
interface RackDevice {
  id: Panel;
  name: string;
  units: number;
  depthMm: number;
  accent: string;
}

export const rackDevices: RackDevice[] = [
  {
    id: "server",
    name: "Rack server",
    units: 2,
    depthMm: 720,
    accent: "#50c8ff",
  },
  {
    id: "gpu",
    name: "GPU accelerator",
    units: 4,
    depthMm: 920,
    accent: "#b3ed47",
  },
  {
    id: "node",
    name: "Microserver cluster",
    units: 4,
    depthMm: 650,
    accent: "#65efc6",
  },
  {
    id: "switch",
    name: "Ethernet switch",
    units: 1,
    depthMm: 420,
    accent: "#44e0ce",
  },
  {
    id: "optic",
    name: "Optical router",
    units: 2,
    depthMm: 500,
    accent: "#3cb2ff",
  },
  {
    id: "flash",
    name: "NVMe shelf",
    units: 3,
    depthMm: 700,
    accent: "#c790ff",
  },
  {
    id: "disk",
    name: "Disk enclosure",
    units: 4,
    depthMm: 820,
    accent: "#ffb354",
  },
  {
    id: "rectifier",
    name: "Rectifier module",
    units: 4,
    depthMm: 520,
    accent: "#39dbea",
  },
  {
    id: "battery",
    name: "Battery module",
    units: 4,
    depthMm: 680,
    accent: "#ff865b",
  },
  {
    id: "scope",
    name: "Signal analyzer",
    units: 5,
    depthMm: 460,
    accent: "#6dff99",
  },
];

export type Device = RackDevice | LabDevice;
export const devices: Device[] = [...rackDevices, ...labDevices];

export const rackIds = [
  "compute",
  "edge",
  "gpu",
  "storage",
  "network",
  "hpc",
  "flash",
  "archive",
  "kvm",
  "blade",
];

export const supportsRack = (model: Cabinet): boolean =>
  rackIds.includes(model.id);
export const deviceById = (id: string): Device | undefined =>
  devices.find((d) => d.id === id);

export type Mount = { unit: number; id: string };

export const deviceUnits = (id: string): number => deviceById(id)?.units ?? 1;

export const endUnit = (m: Mount): number => {
  const device = deviceById(m.id);
  return device ? m.unit + device.units - 1 : m.unit;
};

export const atUnit = (
  layout: readonly Mount[],
  unit: number,
): Mount | undefined =>
  layout.find((m) => m.unit <= unit && unit <= endUnit(m));

export const fitsDepth = (rack: Cabinet, device: Device): boolean =>
  device.depthMm <= usableDepthMm(rack.depthMm);

export function canMount(
  rack: Cabinet,
  layout: readonly Mount[],
  mount: Mount,
): boolean {
  const device = deviceById(mount.id);
  if (!supportsRack(rack) || !device || !fitsDepth(rack, device)) return false;
  if (!Number.isInteger(mount.unit) || mount.unit < 1) return false;
  const mountEnd = mount.unit + device.units - 1;
  if (mountEnd > unitCount(rack)) return false;
  return layout.every((existing) => {
    const existingDevice = deviceById(existing.id);
    if (!existingDevice) return false;
    const existingEnd = existing.unit + existingDevice.units - 1;
    return mountEnd < existing.unit || mount.unit > existingEnd;
  });
}

export function validLayout(rack: Cabinet, value: unknown): value is Mount[] {
  if (
    !supportsRack(rack) ||
    !Array.isArray(value) ||
    value.length > unitCount(rack)
  ) {
    return false;
  }
  const seen: Mount[] = [];
  for (const item of value) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof (item as { id?: unknown }).id !== "string" ||
      typeof (item as { unit?: unknown }).unit !== "number"
    ) {
      return false;
    }
    const mount: Mount = {
      id: (item as { id: string }).id,
      unit: (item as { unit: number }).unit,
    };
    if (!canMount(rack, seen, mount)) return false;
    seen.push(mount);
  }
  return true;
}

// Starter visual templates leave open space for additional presets.
export function starterLayout(rack: Cabinet): Mount[] {
  const capacity = unitCount(rack);
  const layout: Mount[] = [];
  const primary: Record<string, string> = {
    network: "optic",
    gpu: "gpu",
    hpc: "node",
    storage: "disk",
    archive: "disk",
    flash: "flash",
  };
  const main = primary[rack.id] ?? "server";
  for (const [unit, id] of [
    [capacity, "switch"],
    [capacity - 1, "switch"],
    [capacity - 3, "optic"],
    [capacity - 7, main],
    [capacity - 11, main],
    [1, "battery"],
    [5, "rectifier"],
    [9, "flash"],
  ] as const) {
    if (canMount(rack, layout, { unit, id })) layout.push({ unit, id });
  }
  return layout;
}

export type RackDraft = { rack: Cabinet; layout: Mount[] };

/**
 * Read a visual rack template embedded in GLB `userData.rackLayout` for "Configure a copy".
 * Rejects malformed, unsupported, unknown-device, or overlapping layouts.
 */
export function readRackDraft(extras: unknown): RackDraft | undefined {
  if (!extras || typeof extras !== "object" || !("rackLayout" in extras))
    return undefined;
  const data = (extras as { rackLayout?: unknown }).rackLayout;
  if (
    !data ||
    typeof data !== "object" ||
    !("frame" in data) ||
    !("mounts" in data)
  ) {
    return undefined;
  }
  const frame = (data as { frame?: unknown }).frame;
  const mounts = (data as { mounts?: unknown }).mounts;
  const rack = typeof frame === "string" ? findModel(frame) : undefined;
  if (rack && validLayout(rack, mounts)) {
    return {
      rack,
      layout: mounts.map(({ id, unit }) => ({ id, unit })),
    };
  }
  return undefined;
}
