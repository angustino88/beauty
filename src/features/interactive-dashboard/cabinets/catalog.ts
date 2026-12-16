import {
  CABINET_DEPTH_MAX_MM,
  CABINET_DEPTH_MID_MM,
  CABINET_DEPTH_MIN_MM,
  CABINET_WIDTH_STD_MM,
  CABINET_WIDTH_WIDE_MM,
  cabinetHeightM,
  mm,
} from "./dimensions.ts";

export type Panel =
  | "server"
  | "gpu"
  | "disk"
  | "blade"
  | "switch"
  | "fiber"
  | "battery"
  | "meter"
  | "fan"
  | "radiator"
  | "pump"
  | "console"
  | "vent"
  | "optic"
  | "sled"
  | "coldplate"
  | "node"
  | "flash"
  | "tape"
  | "drawer"
  | "linecard"
  | "patch"
  | "rectifier"
  | "cells"
  | "transfer"
  | "breaker"
  | "scope"
  | "gauge"
  | "louver"
  | "twinfan"
  | "coil"
  | "manifold"
  | "plc"
  | "coax"
  | "clock";

type Bank = [panel: Panel, count: number, units: number];

export interface Cabinet {
  id: string;
  name: string;
  family: string;
  finish: string;
  accent: string;
  depthMm: number;
  widthMm?: number;
  banks: Bank[];
}

/**
 * Visual-only cabinet presets for GLB generation.
 * U height, power, weight, and ports come from the backend's equipment and product-model data,
 * never from these illustrative geometry presets.
 */
export const cabinets: Cabinet[] = [
  {
    id: "compute",
    name: "Compute rack",
    family: "Compute",
    finish: "#384351",
    accent: "#5fbfff",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["switch", 2, 1],
      ["server", 20, 2],
    ],
  },
  {
    id: "gpu",
    name: "GPU cluster",
    family: "Compute",
    finish: "#232c34",
    accent: "#b1ef55",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["switch", 2, 1],
      ["gpu", 5, 8],
    ],
  },
  {
    id: "blade",
    name: "Blade chassis",
    family: "Compute",
    finish: "#b2c1cf",
    accent: "#30d9ed",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["vent", 1, 2],
      ["blade", 4, 10],
    ],
  },
  {
    id: "storage",
    name: "Disk array",
    family: "Storage",
    finish: "#303a46",
    accent: "#f9ac45",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["server", 2, 2],
      ["disk", 9, 4],
      ["vent", 1, 2],
    ],
  },
  {
    id: "network",
    name: "Core switch",
    family: "Network",
    finish: "#36465b",
    accent: "#22d9b4",
    depthMm: CABINET_DEPTH_MIN_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [
      ["switch", 5, 2],
      ["vent", 1, 2],
      ["switch", 5, 2],
      ["vent", 1, 2],
      ["switch", 5, 2],
      ["vent", 2, 4],
    ],
  },
  {
    id: "fiber",
    name: "Fiber patch",
    family: "Network",
    finish: "#d4dce6",
    accent: "#ffc530",
    depthMm: CABINET_DEPTH_MIN_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [
      ["fiber", 10, 4],
      ["vent", 1, 2],
    ],
  },
  {
    id: "ups",
    name: "Modular UPS",
    family: "Power",
    finish: "#424955",
    accent: "#40e6c5",
    depthMm: CABINET_DEPTH_MID_MM,
    banks: [
      ["meter", 1, 8],
      ["battery", 8, 4],
      ["vent", 1, 2],
    ],
  },
  {
    id: "pdu",
    name: "Power cabinet",
    family: "Power",
    finish: "#e1e5e7",
    accent: "#ff873c",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["meter", 1, 6],
      ["breaker", 3, 10],
      ["vent", 1, 6],
    ],
  },
  {
    id: "cooling",
    name: "In-row cooler",
    family: "Cooling",
    finish: "#c6d1dc",
    accent: "#5adbf3",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["meter", 1, 6],
      ["fan", 3, 12],
    ],
  },
  {
    id: "liquid",
    name: "Liquid CDU",
    family: "Cooling",
    finish: "#2c3948",
    accent: "#559cff",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["radiator", 1, 20],
      ["meter", 1, 6],
      ["pump", 2, 8],
    ],
  },
  {
    id: "edge",
    name: "Edge server",
    family: "Compute",
    finish: "#4a5565",
    accent: "#c0a0ff",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["switch", 2, 1],
      ["server", 6, 2],
      ["disk", 2, 4],
      ["vent", 1, 2],
    ],
  },
  {
    id: "kvm",
    name: "KVM console",
    family: "Control",
    finish: "#293443",
    accent: "#60bcff",
    depthMm: CABINET_DEPTH_MID_MM,
    banks: [
      ["switch", 2, 2],
      ["console", 1, 15],
      ["vent", 1, 3],
      ["server", 8, 2],
      ["disk", 1, 4],
    ],
  },
  {
    id: "hpc",
    name: "HPC sled cluster",
    family: "Compute",
    finish: "#bbc8d3",
    accent: "#34e2d8",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["optic", 2, 2],
      ["sled", 6, 6],
      ["vent", 1, 2],
    ],
  },
  {
    id: "coldplate",
    name: "Cold plate compute",
    family: "Compute",
    finish: "#253850",
    accent: "#70b9ff",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["optic", 1, 2],
      ["coldplate", 5, 8],
    ],
  },
  {
    id: "micro",
    name: "Microserver pod",
    family: "Compute",
    finish: "#eaebed",
    accent: "#b6ea4c",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["switch", 1, 2],
      ["node", 3, 4],
      ["vent", 1, 2],
    ],
  },
  {
    id: "flash",
    name: "NVMe flash array",
    family: "Storage",
    finish: "#262434",
    accent: "#d291ff",
    depthMm: CABINET_DEPTH_MID_MM,
    banks: [
      ["optic", 1, 2],
      ["flash", 12, 3],
      ["server", 2, 2],
    ],
  },
  {
    id: "tape",
    name: "Tape library",
    family: "Storage",
    finish: "#414b56",
    accent: "#67ebbc",
    depthMm: CABINET_DEPTH_MAX_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [
      ["meter", 1, 6],
      ["tape", 2, 15],
      ["drawer", 1, 6],
    ],
  },
  {
    id: "archive",
    name: "Archive drawers",
    family: "Storage",
    finish: "#657183",
    accent: "#ffb242",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [
      ["server", 1, 2],
      ["drawer", 5, 8],
    ],
  },
  {
    id: "spine",
    name: "Spine chassis",
    family: "Network",
    finish: "#26343e",
    accent: "#55dcf4",
    depthMm: CABINET_DEPTH_MID_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [
      ["vent", 1, 3],
      ["linecard", 1, 16],
      ["optic", 2, 2],
      ["linecard", 1, 16],
      ["vent", 1, 3],
    ],
  },
  {
    id: "dwdm",
    name: "Optical transport",
    family: "Network",
    finish: "#b4bdcc",
    accent: "#51e4d6",
    depthMm: CABINET_DEPTH_MIN_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [
      ["optic", 4, 2],
      ["fiber", 1, 4],
      ["linecard", 1, 14],
      ["fiber", 1, 4],
      ["optic", 6, 2],
    ],
  },
  {
    id: "copper",
    name: "Copper cross-connect",
    family: "Network",
    finish: "#263749",
    accent: "#368fff",
    depthMm: CABINET_DEPTH_MIN_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [["patch", 7, 6]],
  },
  {
    id: "rectifier",
    name: "Telecom rectifier",
    family: "Power",
    finish: "#cfd5d9",
    accent: "#52d0eb",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["meter", 1, 6],
      ["rectifier", 4, 4],
      ["battery", 4, 5],
    ],
  },
  {
    id: "battery",
    name: "Battery string",
    family: "Power",
    finish: "#222b39",
    accent: "#82e08d",
    depthMm: CABINET_DEPTH_MAX_MM,
    banks: [["cells", 6, 7]],
  },
  {
    id: "transfer",
    name: "Transfer switch",
    family: "Power",
    finish: "#dddfe4",
    accent: "#f7ad34",
    depthMm: CABINET_DEPTH_MID_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [
      ["meter", 1, 6],
      ["transfer", 1, 16],
      ["breaker", 1, 10],
      ["vent", 1, 4],
    ],
  },
  {
    id: "analyzer",
    name: "Power analyzer",
    family: "Power",
    finish: "#466071",
    accent: "#e7d54e",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["scope", 1, 10],
      ["gauge", 2, 5],
      ["breaker", 1, 10],
    ],
  },
  {
    id: "load",
    name: "Load bank",
    family: "Power",
    finish: "#a44d32",
    accent: "#ffb94c",
    depthMm: CABINET_DEPTH_MID_MM,
    banks: [
      ["gauge", 1, 5],
      ["louver", 2, 12],
      ["breaker", 1, 10],
    ],
  },
  {
    id: "fanwall",
    name: "Fan wall",
    family: "Cooling",
    finish: "#566779",
    accent: "#4bdccd",
    depthMm: CABINET_DEPTH_MIN_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [["twinfan", 5, 8]],
  },
  {
    id: "exchanger",
    name: "Heat exchanger",
    family: "Cooling",
    finish: "#e0e5ed",
    accent: "#008edb",
    depthMm: CABINET_DEPTH_MID_MM,
    widthMm: CABINET_WIDTH_WIDE_MM,
    banks: [
      ["gauge", 1, 5],
      ["coil", 1, 31],
      ["louver", 1, 6],
    ],
  },
  {
    id: "manifold",
    name: "Coolant manifold",
    family: "Cooling",
    finish: "#303f54",
    accent: "#39adff",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["gauge", 1, 5],
      ["manifold", 1, 37],
    ],
  },
  {
    id: "plc",
    name: "PLC automation",
    family: "Control",
    finish: "#b7c4c6",
    accent: "#5dd7a7",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["meter", 1, 6],
      ["plc", 4, 7],
      ["vent", 1, 2],
    ],
  },
  {
    id: "scope",
    name: "Instrument stack",
    family: "Control",
    finish: "#cfdae5",
    accent: "#67fb9b",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["scope", 2, 9],
      ["gauge", 1, 5],
      ["coax", 2, 3],
      ["vent", 1, 3],
    ],
  },
  {
    id: "timing",
    name: "Timing reference",
    family: "Control",
    finish: "#354156",
    accent: "#ff9647",
    depthMm: CABINET_DEPTH_MIN_MM,
    banks: [
      ["clock", 1, 6],
      ["coax", 3, 3],
      ["optic", 1, 2],
      ["vent", 1, 3],
    ],
  },
];

export const widthMmOf = (model: Cabinet): number =>
  model.widthMm ?? CABINET_WIDTH_STD_MM;
export const widthOf = (model: Cabinet): number => mm(widthMmOf(model));
export const depthOf = (model: Cabinet): number => mm(model.depthMm);
export const unitCount = (model: Pick<Cabinet, "banks">): number =>
  model.banks.reduce((n, [, count, units]) => n + count * units, 0);
export const heightOf = (model: Cabinet): number =>
  cabinetHeightM(unitCount(model));
export const findModel = (id?: string): Cabinet | undefined =>
  cabinets.find((item) => item.id === id);
