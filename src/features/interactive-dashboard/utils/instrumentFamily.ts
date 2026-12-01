const families = [
  ["microscope", /microscope|inspection scope/],
  [
    "chamber",
    /(?:environmental|climat(?:ic|e)|thermal|temperature|humidity|benchtop)\s+(?:test\s+)?chamber/,
  ],
  [
    "hil",
    /\bhil\b.*(?:simulator|chassis|rack)|hardware.in.the.loop.*(?:simulator|chassis)|scalexio/,
  ],
  ["logicAnalyzer", /logic\s+analy[sz]er|saleae/],
  [
    "vector",
    /vector|vn16\d+|vn56\d+|vn76\d+|vn89\d+|vt80\d+|vt\s?system|cancase/,
  ],
  ["lauterbach", /lauterbach|trace32|powerdebug/],
  ["rpi", /raspberry|\brpi\b|sbc/],
  [
    "board",
    /embedded|board|devkit|dut|ecu|mcu|fpga|microcontroller|target|nucleo|stm32|adas/,
  ],
  ["debugger", /debug|jtag|swd|logic|probe|trace|segger|j-?link/],
  ["solder", /solder|rework|hotair|weller|hakko/],
  ["rf", /spectrum|vna|\brf\b|signal|waveform|awg|33522|generator/],
  ["network", /switch|router|network|ethernet|catalyst/],
  ["server", /server|storage|chassis/],
  ["scope", /oscilloscope|scope|mso|dso/],
  ["supply", /power supply|bench supply|dc supply|dp831|toellner|toe\s?89/],
  [
    "power",
    /supply|power|battery|ups|pdu|dp831|toellner|toe\s?89|itech|it8512|electronic\s?load/,
  ],

  ["meter", /meter|measurement|fluke|dmm|34461/],
  ["computer", /laptop|computer|workstation|monitor/],
] as const;

export function instrumentFamily(name: string, category?: string | null) {
  for (const label of [name, category]) {
    if (!label) continue;
    const match = families.find(([, pattern]) =>
      pattern.test(label.toLowerCase()),
    );
    if (match) return match[0];
  }
  return "generic";
}
