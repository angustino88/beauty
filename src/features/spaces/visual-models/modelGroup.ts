export type ModelGroup = "all" | "embedded" | "furniture" | "it" | "custom";

export const MODEL_GROUPS: readonly { value: ModelGroup; label: string }[] = [
  { value: "all", label: "All" },
  { value: "embedded", label: "Embedded" },
  { value: "furniture", label: "Furniture" },
  { value: "it", label: "IT" },
  { value: "custom", label: "Custom" },
];

const IT_PATTERN =
  /\b(blade|tape library|patch panel|optical transport|gpu server|nvme|disk enclosure|laptop|mini pc|compact workstation|ups|battery cabinet|power distribution|pdu|rpp|in[- ]row cooler|crah|cdu|transfer switch|load bank|fan wall|heat exchanger|coolant manifold|rectifier|plc control|timing reference|instrument stack)\b/;

const FURNITURE_PATTERN =
  /\b(workbench|workstation|cabinet|shelving|cart|fume hood|stool|chair|drawer|gantry|cable|table|desk|locker|parts bin|transit case|instrument bench|corner bench)\b/;

const EMBEDDED_PATTERN =
  /\b(oscilloscope|power supply|power source|source-measure|jtag|debugger|logic|dev board|development board|development kit|current profiler|pcb assembly|differential probe|dut|hil|solder|rework|fume extractor|chamber|rf|spectrum|network analyzer|vna|bms|battery simulator|thermal camera|benchtop instrument|vector|vn\d+[a-z]?|vt system|can fd|breakout box|lauterbach|trace32|powerdebug|segger|j-link|raspberry|stm32|nucleo|ecu|lidar|radar|rigol|dp831|toellner|toe\s?89\d*|itech|electronic load|waveform|keysight|fluke|usb protocol analyzer|usb-c pd & usb4 protocol analyzer|lcr meter|lcr & impedance analyzer|multimeter|microscope|embedded test rack)\b/;

/** Classify a 3D library model into a filter tab based on its display name. */
export function classifyModelGroup(name: string): Exclude<ModelGroup, "all"> {
  const normalized = name.toLowerCase();
  if (!normalized.startsWith("reference")) return "custom";
  if (/\bhil\b/.test(normalized)) return "embedded";
  if (IT_PATTERN.test(normalized)) return "it";
  if (FURNITURE_PATTERN.test(normalized)) return "furniture";
  if (EMBEDDED_PATTERN.test(normalized)) return "embedded";
  return "it";
}

/** Count models in each filter group for tab badges. */
export function countModelGroups<T extends { name: string }>(
  assets: readonly T[],
): Record<ModelGroup, number> {
  const counts: Record<ModelGroup, number> = {
    all: assets.length,
    embedded: 0,
    furniture: 0,
    it: 0,
    custom: 0,
  };
  for (const item of assets) {
    counts[classifyModelGroup(item.name)] += 1;
  }
  return counts;
}
