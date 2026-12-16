/**
 * Visual-only lab device and computer presets for GLB generation.
 * Dimensions are illustrative millimeters for mesh proportions; authoritative U height,
 * power, weight, and ports come from the backend's equipment and product-model data.
 */
export const labFamilies = [
  "Development boards",
  "Interfaces",
  "Measurement",
  "Power & I/O",
  "Laptops",
  "Mini PCs",
] as const;

export interface LabDevice {
  id: string;
  family: (typeof labFamilies)[number];
  name: string;
  units: number;
  widthMm: number;
  depthMm: number;
  accent: string;
}

function device(
  family: LabDevice["family"],
  id: string,
  name: string,
  units: number,
  widthMm: number,
  depthMm: number,
  accent: string,
): LabDevice {
  return { family, id, name, units, widthMm, depthMm, accent };
}

export const labDevices: LabDevice[] = [
  device("Development boards", "mcu", "MCU dev board", 1, 130, 86, "#006e79"),
  device(
    "Development boards",
    "fpga",
    "FPGA development kit",
    1,
    180,
    118,
    "#542f83",
  ),
  device("Development boards", "sbc", "Linux dev board", 1, 126, 82, "#107143"),
  device(
    "Development boards",
    "drive",
    "Motor control dev board",
    2,
    158,
    112,
    "#9e2332",
  ),
  device(
    "Development boards",
    "imu",
    "Sensor development kit",
    1,
    108,
    78,
    "#174a91",
  ),
  device("Interfaces", "jtag", "JTAG debugger", 1, 114, 84, "#f98c30"),
  device("Interfaces", "logic", "Logic analyzer", 1, 138, 90, "#32d2fb"),
  device("Interfaces", "can", "CAN FD interface", 2, 180, 110, "#fcbb34"),
  device("Interfaces", "usb", "USB protocol analyzer", 2, 166, 108, "#9778ff"),
  device("Interfaces", "serial", "Serial breakout box", 2, 208, 110, "#36d8bb"),
  device(
    "Measurement",
    "dso",
    "Mixed-signal oscilloscope",
    5,
    348,
    200,
    "#43dcff",
  ),
  device("Measurement", "awg", "Waveform generator", 3, 278, 224, "#60e7bd"),
  device("Measurement", "dmm", "Bench multimeter", 3, 262, 208, "#ffc34d"),
  device(
    "Measurement",
    "spectrum",
    "Spectrum analyzer",
    5,
    398,
    314,
    "#ffbf48",
  ),
  device("Measurement", "lcr", "LCR meter", 3, 292, 238, "#93e371"),
  device(
    "Power & I/O",
    "psu",
    "Triple DC power supply",
    4,
    288,
    270,
    "#46c2ff",
  ),
  device("Power & I/O", "eload", "Electronic load", 4, 314, 286, "#eb8155"),
  device("Power & I/O", "smu", "Source-measure unit", 3, 342, 258, "#76efcf"),
  device("Power & I/O", "bms", "Battery simulator", 4, 382, 304, "#b998ff"),
  device("Power & I/O", "hil", "HIL I/O module", 4, 418, 272, "#39d6bf"),
  device(
    "Laptops",
    "ultrabook-13",
    "13-inch ultrabook",
    1,
    304,
    215,
    "#abbfd2",
  ),
  device(
    "Laptops",
    "laptop-pro-16",
    "16-inch creator laptop",
    1,
    356,
    248,
    "#4a4e57",
  ),
  device(
    "Laptops",
    "laptop-mobile-16",
    "16-inch performance laptop",
    1,
    363,
    250,
    "#78838e",
  ),
  device(
    "Laptops",
    "laptop-business-16",
    "16-inch engineering laptop",
    1,
    354,
    241,
    "#252831",
  ),
  device(
    "Laptops",
    "laptop-slim-16",
    "16-inch slim laptop",
    1,
    354,
    240,
    "#bdc4cb",
  ),
  device(
    "Mini PCs",
    "compact-desktop",
    "Compact desktop",
    2,
    127,
    127,
    "#c5cbd1",
  ),
  device(
    "Mini PCs",
    "studio-desktop",
    "Desktop compute cube",
    3,
    197,
    197,
    "#c5cbd1",
  ),
  device(
    "Mini PCs",
    "mini-tower-pc",
    "Mini performance PC",
    3,
    211,
    218,
    "#343b46",
  ),
  device("Mini PCs", "sff-pc", "Small-form-factor PC", 2, 182, 178, "#303743"),
  device("Mini PCs", "micro-pc", "Tiny desktop PC", 2, 179, 183, "#21252b"),
];

export function isComputer(d: LabDevice): boolean {
  return d.family === "Laptops" || d.family === "Mini PCs";
}

export function matchesDevice(d: LabDevice, query: string): boolean {
  const category = isComputer(d) ? "computer" : "embedded";
  const text = [d.name, d.id, d.family, category].join(" ").toLowerCase();
  return text.includes(query.toLowerCase().trim().replace(/\s+/g, " "));
}
