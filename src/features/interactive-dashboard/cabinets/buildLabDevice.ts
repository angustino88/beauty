import * as T from "three";
import { RACK_U_MM, TRAY_CLEARANCE_MM, mm } from "./dimensions.ts";
import { printWidth } from "./printSurface.ts";
import { hardwareKit } from "./buildCabinet.ts";
import { buildComputer } from "./buildComputer.ts";
import { isComputer, type LabDevice } from "./embedded.ts";
import { artwork, display, type Artwork } from "./labArtwork.ts";
import { populateBoard } from "./labBoards.ts";

const black = "#101a24",
  trim = "#334253",
  steel = "#a7b4c1",
  pearl = "#d9e1e8",
  red = "#e84137",
  gold = "#e3b555";
type Kit = ReturnType<typeof hardwareKit>;

function instrument(
  kit: Kit,
  art: Artwork,
  device: LabDevice,
  h: number,
  d: number,
  fine: boolean,
) {
  const { id, name, accent } = device;
  const { rect, print, line } = art;
  const { box, disc } = kit;
  const compact = device.family === "Interfaces";
  const dark = [
    "jtag",
    "logic",
    "serial",
    "spectrum",
    "eload",
    "smu",
    "hil",
  ].includes(id);
  const base = dark ? "#232f40" : "#e3e9ee",
    ink = dark ? pearl : trim;
  const face = h - 24;
  const y = (fraction: number) => face * (1 - fraction) + 12;
  // Case, boots, cooling louvers and service side.
  box(dark ? trim : "#adbcca", 0, h / 2, -d / 2, 974, h - 32, d - 20, 10);
  for (const s of [-1, 1]) {
    box(trim, 0, h / 2, -d / 2 + s * (d / 2 - 28), 1000, face, 54);
    box(dark ? black : steel, s * 478, h / 2, -d / 2, 42, face - 16, d - 45, 7);
    for (const z of [-d + 66, -66]) box(black, s * 392, 10, z, 106, 20, 68);
    for (let i = 0; i < 14; i++) {
      const z = -d * 0.8 + i * d * 0.024;
      box(black, s * 500, h * 0.54, z, 2, face * 0.46, 7);
    }
    box(black, s * 372, h / 2, -d, 152, face * 0.62, 6);
    for (let i = 0; i < 9; i++)
      box(steel, s * 372, h / 2 - (i - 4) * face * 0.062, -d - 4, 137, 4, 5);
    box(accent, s * 500, h * 0.8, -d * 0.28, 3, 9, d * 0.32);
    for (const row of [0.1, 0.9]) {
      disc(steel, s * 476, y(row), 3, 7, 6);
      if (fine) {
        box(black, s * 476, y(row), 6, 9, 1.6, 1);
        box(black, s * 476, y(row), 6, 1.6, 9, 1);
      }
    }
  }
  box(black, 0, h / 2, -d, 168, face * 0.42, 12);
  box(steel, 0, h / 2, -d - 8, 105, face * 0.24, 6);
  box(black, 0, h / 2, -d - 12, 83, face * 0.16, 5);
  box(black, -225, h / 2, -d, 106, 46, 8);
  box(steel, -225, h / 2, -d - 7, 83, 29, 6);
  box(black, -225, h / 2, -d - 11, 64, 18, 5);
  for (let i = 0; i < 17; i++)
    box(trim, 82 + i * 19, h - 15, -d * 0.7, 9, 3, d * 0.27);
  box(accent, -302, h - 15, -d * 0.16, 222, 3, 16);
  rect(0, 0, 1000, face, base);
  rect(0, 0, 1000, 7, accent);
  print(
    name.toUpperCase(),
    50,
    face * 0.108,
    Math.min(23, face * 0.073),
    ink,
    645,
  );
  print(
    "LM  /  " + id.toUpperCase(),
    746,
    face * 0.108,
    Math.min(19, face * 0.07),
    ink,
    185,
  );
  for (const s of [-1, 1]) {
    rect(s < 0 ? 0 : 984, 0, 16, face, trim);
    for (const f of [0.1, 0.9])
      rect(s < 0 ? 19 : 972, face * f - 1, 9, 2, black);
  }

  function knob(x: number, f: number, r: number) {
    const cy = y(f);
    disc(black, x, cy, 8, r + 4, 12);
    disc(steel, x, cy, 29, r, 36);
    if (fine) {
      // Raised grip ribs around the barrel, behind the inset end cap.
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        const rib = new T.BoxGeometry(2.2, 2.2, 29).rotateZ(angle);
        kit.add(
          rib,
          trim,
          x + r * Math.cos(angle),
          cy + r * Math.sin(angle),
          29,
        );
      }
    }
    disc(trim, x, cy, 48, r * 0.85, 5);
    box(accent, x, cy + r * 0.56, 52, 5, r * 0.55, 4);
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.375;
      line(
        [r + 9, r + 16].map((v) => [
          500 + x + Math.sin(a) * v,
          face * f - Math.cos(a) * v,
        ]),
        ink,
        2.5,
      );
    }
  }
  function socket(x: number, f: number, c: string, label: string, r = 22) {
    const cy = y(f);
    disc(black, x, cy, 8, r + 4, 12);
    disc(c, x, cy, 23, r, 24);
    if (fine) {
      disc(c === steel ? trim : black, x, cy, 28, r + 1, 2);
      disc(c, x, cy, 35, r * 0.86, 3);
    }
    disc(black, x, cy, 36, r * 0.56, 5);
    disc(gold, x, cy, 39, r * 0.2, 3);
    print(label, 500 + x - r, face * f - r - 9, 13, ink, 2 * r + 11);
  }
  function keys(x: number, f: number, n: number, rows: number, dx = 51) {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++) {
        const cx = x + i * dx,
          cy = y(f) - j * 36;
        box(black, cx, cy, 6, dx - 6, 29, 8);
        box(
          i === n - 1 && j === 0 ? accent : dark ? steel : trim,
          cx,
          cy,
          13,
          dx - 10,
          24,
          11,
          3,
        );
        box(dark ? black : pearl, cx, cy, 19, 11, 3, 2);
      }
  }
  function terminals(count: number) {
    for (let i = 0; i < count; i++) {
      const x = ((i - (count - 1) / 2) * 816) / count;
      box("#167a60", x, y(0.73), 18, 805 / count, face * 0.34, 32);
      box(black, x, y(0.79), 36, 482 / count, face * 0.1, 6);
      disc(steel, x, y(0.665), 35, Math.min(13, 238 / count), 7);
      box(trim, x, y(0.665), 40, 15, 3, 3);
      print(String(i + 1).padStart(2, "0"), x + 491, face * 0.955, 13, ink);
    }
  }
  function serial(x: number) {
    box(steel, x, y(0.51), 15, 286, 91, 22);
    box(black, x, y(0.51), 30, 189, 76, 17);
    for (const sign of [-1, 1]) disc(gold, x + sign * 119, y(0.51), 32, 14, 31);
    for (let i = 0; i < 9; i++)
      disc(
        gold,
        x + (i < 5 ? i - 2 : i - 6.5) * 34,
        y(0.51) + (i < 5 ? 16 : -16),
        43,
        6,
        13,
      );
  }

  if (compact) {
    for (let i = 0; i < 4; i++) {
      disc(black, -396 + i * 44, y(0.86), 6, 11, 9);
      disc(i === 2 ? "#8eff91" : accent, -396 + i * 44, y(0.86), 12, 7, 5);
    }
    if (id === "jtag" || id === "logic") {
      const banks = id === "jtag" ? 1 : 2;
      for (let b = 0; b < banks; b++) {
        const x = (b - (banks - 1) / 2) * 439;
        box(trim, x, y(0.49), 12, 405, 92, 25);
        box(black, x, y(0.49), 27, 382, 76, 8);
        for (const row of [-1, 1])
          for (let i = 0; i < 10; i++)
            box(gold, x + (i - 4.5) * 35, y(0.49) + row * 17, 39, 9, 9, 19);
        // Corner marks identify the first pin on each ribbon connector.
        const left = x + 500 - 202;
        line(
          [
            [left - 8, face * 0.49 - 27],
            [left - 8, face * 0.49 - 53],
            [left + 24, face * 0.49 - 53],
          ],
          accent,
          4,
        );
        print(
          id === "jtag"
            ? "SWD  /  JTAG"
            : b === 0
              ? "D00  –  D15"
              : "D16  –  D31",
          x + 390,
          face * 0.236,
          16,
          ink,
        );
      }
      if (id === "jtag") {
        socket(-331, 0.49, steel, "TRIG", 31);
        box(accent, 340, y(0.49), 14, 82, 43, 24);
      }
    } else if (id === "can") {
      for (const x of [-210, 210]) {
        serial(x);
        print(x < 0 ? "BUS A" : "BUS B", x + 466, face * 0.8, 18, ink);
      }
    } else if (id === "usb") {
      for (const x of [-281, 281]) {
        box(steel, x, y(0.52), 14, 176, 86, 24);
        box(black, x, y(0.52), 29, 156, 70, 8);
        box("#1676d1", x, y(0.49), 34, 133, 19, 9);
        for (let i = 0; i < 5; i++)
          box(gold, x + (i - 2) * 22, y(0.49) - 10, 38, 9, 6, 5);
        print(x < 0 ? "HOST" : "DEVICE", x + 470, face * 0.29, 17, ink);
      }
      line(
        [
          [360, face * 0.52],
          [640, face * 0.52],
          [600, face * 0.42],
        ],
        accent,
        9,
      );
    } else {
      serial(-282);
      print("RS-232", 170, face * 0.24, 16, ink);
      for (let i = 0; i < 8; i++)
        socket(
          -65 + i * 65,
          0.5,
          [red, black, "#378bdc", gold][i % 4],
          String(i + 1),
          19,
        );
    }
    return;
  }
  if (id === "hil") {
    for (let i = 0; i < 8; i++) {
      const x = -385 + i * 110;
      box(black, x, y(0.39), 8, 98, face * 0.43, 14);
      box(steel, x, y(0.39), 16, 78, face * 0.34, 8);
      for (const s of [-1, 1])
        for (let j = 0; j < 4; j++)
          disc(black, x + s * 17, y(0.39) + (j - 1.5) * 18, 22, 6, 6);
      print("I/O " + (i + 1), x + 468, face * 0.72, 18, ink);
      box(i % 3 ? accent : gold, x, y(0.824), 12, 41, 12, 14);
    }
    return;
  }
  const big = id === "dso" || id === "spectrum";
  const outputs = id === "psu" || id === "bms";
  const screenWidth = big ? 565 : outputs ? 434 : 493;
  const screenHeight =
    face * (big ? 0.62 : id === "psu" ? 0.505 : id === "bms" ? 0.364 : 0.65);
  const screenY = face * 0.165;
  display(art, id, accent, 65, screenY, screenWidth, screenHeight);
  for (const s of [-1, 1]) {
    box(
      black,
      -435 + screenWidth / 2,
      y(0.165) - screenHeight / 2 + s * (screenHeight / 2 + 6),
      8,
      screenWidth + 20,
      11,
      11,
    );
    box(
      black,
      -435 + screenWidth / 2 + s * (screenWidth / 2 + 5),
      y(0.165) - screenHeight / 2,
      8,
      10,
      screenHeight,
      11,
    );
  }
  if (big) {
    keys(185, 0.215, 3, 3, 46);
    knob(377, 0.32, 44);
    if (id === "dso") {
      for (const x of [193, 278, 363]) knob(x, 0.595, 23);
      for (let i = 0; i < 4; i++)
        socket(
          -345 + i * 191,
          0.888,
          [gold, "#3dbee8", "#c488f0", "#37bb91"][i],
          "CH" + (i + 1),
          19,
        );
    } else {
      keys(188, 0.54, 5, 3, 48);
      socket(338, 0.846, gold, "RF IN", 29);
      socket(-91, 0.89, steel, "REF", 15);
    }
  } else if (outputs) {
    knob(345, 0.33, 42);
    keys(80, 0.232, 3, id === "psu" ? 4 : 2, 53);
    if (id === "psu")
      for (let i = 0; i < 3; i++) {
        socket(-368 + i * 300, 0.823, red, "CH" + (i + 1));
        socket(-285 + i * 300, 0.823, black, "COM");
      }
    else terminals(16);
  } else if (id === "dmm" || id === "lcr") {
    keys(132, 0.23, 5, 3, 56);
    for (let i = 0; i < 4; i++)
      socket(
        153 + i * 85,
        0.767,
        id === "lcr" ? steel : [red, black, red, red][i],
        (id === "lcr"
          ? ["HC", "HP", "LP", "LC"]
          : ["V Ω", "COM", "mA", "10 A"])[i],
        19,
      );
  } else {
    keys(131, 0.248, id === "smu" ? 3 : 2, 2);
    knob(362, 0.351, 34);
    if (id === "smu")
      for (let i = 0; i < 4; i++)
        socket(
          143 + i * 82,
          0.776,
          i % 2 ? black : red,
          ["HI", "LO", "S+", "S−"][i],
          14,
        );
    else
      for (const s of [-1, 1])
        socket(
          269 + s * 89,
          0.755,
          id === "awg" ? steel : s < 0 ? red : black,
          id === "awg" ? (s < 0 ? "CH1" : "CH2") : s < 0 ? "IN +" : "IN −",
          id === "awg" ? 23 : 32,
        );
  }
}

export function buildLabDevice(
  device: LabDevice,
  high: boolean,
  mounted = false,
  lidOpen = true,
) {
  const scale = mm(device.widthMm) / 1000;
  const depth = mm(device.depthMm) / scale;
  const height = mm(device.units * RACK_U_MM - TRAY_CLEARANCE_MM) / scale;
  const board = device.family === "Development boards";
  const fine = high && !mounted;
  const kit = hardwareKit(fine, device.accent);
  const width = !high
    ? printWidth.room
    : mounted
      ? printWidth.mounted
      : printWidth.standalone;
  if (isComputer(device))
    return buildComputer(device, width, fine, lidOpen && !mounted);
  const art = artwork(board ? depth : height - 24, width);
  if (board) populateBoard(kit, art, device, depth, fine);
  else instrument(kit, art, device, height, depth, fine);
  const face = new T.Mesh(
    new T.PlaneGeometry(1000, board ? depth : height - 24),
    new T.MeshStandardMaterial({ map: art.texture, roughness: 0.68 }),
  );
  if (board) {
    face.rotation.x = -Math.PI / 2;
    face.position.set(0, 31.2, -depth / 2);
  } else face.position.set(0, height / 2, 1);
  const group = new T.Group();
  group.name = "Reference · " + device.name;
  group.userData.labDevice = device.id;
  group.scale.setScalar(scale);
  group.add(kit.mesh(), face);
  return group;
}
