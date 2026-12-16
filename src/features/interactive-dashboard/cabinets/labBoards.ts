import { CylinderGeometry } from "three";
import type { hardwareKit } from "./buildCabinet";
import type { LabDevice } from "./embedded";
import type { Artwork } from "./labArtwork";

const silver = "#c0cbd2",
  black = "#161e27",
  gold = "#edbd59",
  white = "#ebf2ec";

// Board coordinates follow the silkscreen, with (0,0) at the rear left.
export function populateBoard(
  kit: ReturnType<typeof hardwareKit>,
  art: Artwork,
  device: LabDevice,
  depth: number,
  fine: boolean,
) {
  const { id, accent } = device;
  const { rect, print, line, via } = art;
  const { box, add } = kit;
  function block(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: string,
    base = 31,
  ) {
    box(color, x - 500, base + h / 2, z - depth, w, h, d);
  }
  function round(
    x: number,
    z: number,
    r: number,
    h: number,
    color: string,
    base = 31,
  ) {
    add(
      new CylinderGeometry(r, r, h, fine ? 48 : 16),
      color,
      x - 500,
      base + h / 2,
      z - depth,
    );
  }
  function chip(x: number, z: number, w: number, d: number, pins: number) {
    const left = x - w / 2,
      top = z - d / 2;
    const right = x + w / 2,
      bottom = z + d / 2;
    // Keep the package outline clear of exposed copper pads.
    line(
      [
        [left - 18, top + 2],
        [left - 18, top - 18],
        [left + 2, top - 18],
      ],
      white,
      2,
    );
    line(
      [
        [right + 18, bottom - 2],
        [right + 18, bottom + 18],
        [right - 2, bottom + 18],
      ],
      white,
      2,
    );
    box(black, x - 500, 43, z - depth, w, 24, d, 3);
    round(x - w / 2 + 14, z - d / 2 + 14, 5, 2, "#838d9c", 55);
    for (const s of [-1, 1])
      for (let i = 0; i < pins; i++) {
        const t = (i + 0.5) / pins - 0.5;
        rect(x + t * w - 3, z + s * (d / 2 + 10) - 9, 6, 18, "#d8a94d");
        rect(x + s * (w / 2 + 10) - 9, z + t * d - 3, 18, 6, "#d8a94d");
        block(x + t * w, z + s * (d / 2 + 7), 5, 16, 6, silver);
        block(x + s * (w / 2 + 7), z + t * d, 16, 5, 6, silver);
      }
  }
  function header(x: number, z: number, n: number, rows = 1) {
    block(x, z, n * 23, rows * 23, 26, black);
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < n; i++) {
        const cx = x + (i - (n - 1) / 2) * 23,
          cz = z + (r - (rows - 1) / 2) * 23;
        block(cx, cz, 6, 6, 56, gold, 55);
        if (fine) block(cx, cz, 11, 11, 3, "#b98d35", 57);
      }
    for (let i = 4; i < n - 1; i += 5) {
      const cx = x + (i - (n - 1) / 2) * 23;
      rect(cx - 1, z + rows * 12, 2, 6, white);
      print(String(i + 1), cx - 6, z + rows * 12 + 17, 11);
    }
    print("1", x - n * 11.5, z + rows * 12 + 15, 13);
    print(String(n * rows), x + n * 11.5 - 18, z + rows * 12 + 15, 13);
  }
  function usb(x: number, w: number, h: number, color: string) {
    block(x, depth - 48, w, 98, h, silver);
    block(x, depth + 2, w - 12, 4, h - 12, black, 37);
    block(x, depth + 5, w - 25, 5, 10, color, 31 + h * 0.48);
    if (fine)
      for (let i = 0; i < 5; i++) {
        block(
          x + (i - 2) * w * 0.128,
          depth + 6,
          5,
          4,
          3,
          gold,
          31 + h * 0.48 + 9,
        );
      }
  }
  function push(x: number, z: number, c: string) {
    block(x, z, 52, 52, 20, silver);
    round(x, z, 17, 17, c, 51);
  }
  rect(0, 0, 1000, depth, accent);
  // Thin, repeated trace bundles and silkscreen outlines under raised parts.
  for (const side of [-1, 1])
    for (let i = 0; i < 18; i++) {
      const x = 500 + side * (18 + 8 * i),
        z = depth * 0.5;
      for (const sign of [-1, 1]) {
        line(
          [
            [x, z],
            [x, z + sign * 85],
            [x + side * 112, z + sign * 197],
            [x + side * 112, z + sign * (depth * 0.5 - 59)],
          ],
          "#ffffff31",
          2.6,
        );
        via(x + side * 112, z + sign * 197, 2.4);
      }
    }
  // Route narrower traces between the two rows of passive components.
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const x = s < 0 ? 98 : 887;
      const z = depth * 0.34 + i * 28;
      const dx = 55 + i * 5;
      line(
        [
          [x, z],
          [x - s * dx, z],
          [x - s * (dx + 34), z + 34],
          [x - s * (dx + 55), z + 34],
        ],
        "#ffffff42",
        1.5,
      );
      via(x - s * (dx + 55), z + 34, 3);
    }
  for (const x of [19, 981])
    for (let i = 0; i < 13; i++) via(x, 98 + (i * (depth - 196)) / 12, 3.1);
  block(500, depth / 2, 1000, depth, 15, accent, 16);
  for (const x of [42, 958])
    for (const z of [42, depth - 42]) {
      round(x, z, 24, 16, silver, 0);
      round(x, z, 25, 4, gold);
      round(x, z, 14, 5, black);
    }
  print("LAB   /   " + id.toUpperCase(), 84, 47, 27);
  print("REV  2.1", 810, 46, 17);
  print("GND     3V3     SDA     SCL", 340, depth - 20, 16);
  for (const x of [98, 887])
    for (let i = 0; i < 7; i++) {
      const z = depth * 0.34 + i * 28;
      rect(x - 28, z - 12, 56, 24, "#ffffff59");
      block(x, z, 42, 16, 7, silver);
      block(x, z, 27, 16, 10, i % 2 ? "#956948" : black);
      print(
        "R" + (i + 1 + (x > 500 ? 7 : 0)),
        x > 500 ? x + 31 : x - 52,
        z + 5,
        12,
      );
    }
  for (let i = 0; i < 4; i++) {
    block(366 + i * 38, depth - 84, 26, 12, 7, white);
    block(366 + i * 38, depth - 84, 16, 12, 10, i % 2 ? "#6bff98" : "#f6ad37");
  }
  if (id === "mcu") {
    header(500, 87, 23);
    header(500, depth - 134, 22);
    chip(483, depth * 0.47, 183, 183, 16);
    chip(225, depth * 0.51, 89, 90, 6);
    block(681, depth * 0.47, 80, 39, 17, silver);
    push(805, 202, "#2587ef");
    push(805, depth - 200, "#fa493f");
    usb(184, 121, 50, white);
    print("RESET", 775, 162, 16);
    print("32 BIT   /   MCU", 410, depth * 0.47 + 135, 18);
  } else if (id === "fpga") {
    header(526, 76, 29, 2);
    chip(427, depth * 0.46, 236, 236, 22);
    block(427, depth * 0.46, 146, 146, 9, "#697781", 55);
    chip(691, depth * 0.39, 156, 65, 9);
    chip(691, depth * 0.56, 156, 65, 9);
    for (let i = 0; i < 8; i++) {
      block(303 + i * 57, depth - 146, 46, 87, 24, "#173359");
      block(
        303 + i * 57,
        depth - 146 + (i % 3 ? 16 : -16),
        25,
        33,
        18,
        white,
        55,
      );
      print("S" + i, 292 + i * 57, depth - 196, 14);
    }
    usb(158, 94, 43, black);
    usb(818, 117, 65, "#2873d3");
  } else if (id === "sbc") {
    header(490, 87, 24, 2);
    chip(403, 275, 178, 178, 13);
    block(403, 275, 160, 160, 12, silver, 55);
    chip(645, 266, 114, 147, 10);
    block(197, 267, 99, 124, 32, "#a6b5bb");
    for (const x of [188, 679, 838])
      usb(x, 132, 118, x === 188 ? gold : "#2163bf");
    usb(364, 101, 44, black);
    block(405, 435, 259, 29, 26, white);
    print("DISPLAY", 329, 409, 17);
  } else if (id === "drive") {
    chip(315, 320, 143, 143, 12);
    header(340, 105, 16);
    for (const x of [536, 668, 800]) {
      round(x, 148, 46, 110, "#283645");
      round(x, 148, 41, 4, silver, 141);
      block(x, 355, 116, 214, 18, "#47525d");
      for (let i = 0; i < 6; i++)
        block(x - 49 + i * 19, 355, 9, 200, 94, "#758595", 49);
    }
    for (let i = 0; i < 5; i++) {
      const x = 540 + i * 79;
      block(x, depth - 63, 76, 121, 86, "#128959");
      round(x, depth - 63, 22, 5, silver, 117);
      block(x, depth - 63, 32, 5, 4, black, 122);
      block(x, depth - 2, 51, 5, 45, black, 51);
    }
    usb(211, 95, 42, white);
    print("A       B       C       +       −", 525, depth - 138, 19);
  } else {
    header(516, 100, 20);
    for (const [x, z, name] of [
      [310, 253, "IMU"],
      [674, 253, "MAG"],
      [310, 466, "BARO"],
      [674, 466, "TEMP"],
    ] as const) {
      line(
        [
          [x - 122, z - 92],
          [x + 122, z - 92],
          [x + 122, z + 92],
          [x - 122, z + 92],
          [x - 122, z - 92],
        ],
        "#b5d4fb",
      );
      print(name, x - 105, z - 57, 19);
      if (name === "BARO") {
        round(x, z, 62, 39, silver);
        round(x, z, 15, 3, black, 70);
      } else chip(x, z + 7, name === "IMU" ? 102 : 71, 80, 6);
    }
    usb(207, 106, 42, white);
    push(810, depth - 68, "#ffd15e");
  }
}
