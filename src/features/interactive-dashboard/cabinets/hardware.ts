import type { Panel } from "./catalog.ts";

type Draw = {
  box: (
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    height: number,
    depth: number,
    radius?: number,
  ) => void;
  disc: (
    color: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    depth: number,
  ) => void;
  cable: (color: string, radius: number, points: number[][]) => void;
  fan: (x: number, y: number, radius: number, z: number) => void;
  ring: (
    color: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    thickness: number,
  ) => void;
};

const aluminum = "#aab7c3";
const black = "#111820";
const graphite = "#394956";
const red = "#e95340";
const blue = "#279ce8";

// Centered on the bank. Z is the cabinet face, directly behind the print.
export function panelHardware(
  kind: Panel,
  y: number,
  dy: number,
  z: number,
  accent: string,
  draw: Draw,
) {
  const { box, disc, cable, ring, fan } = draw;
  const top = y + dy / 2;
  function handle(x: number, width: number, cy = y) {
    for (const side of [-1, 1])
      box(aluminum, x + (side * width) / 2, cy, z + 0.04, 0.026, 0.035, 0.08);
    box(black, x, cy, z + 0.083, width + 0.022, 0.036, 0.038, 0.007);
  }
  function port(x: number, cy: number, c: string, radius: number) {
    disc(aluminum, x, cy, z + 0.024, radius, 0.045);
    disc(c, x, cy, z + 0.055, radius * 0.82, 0.026);
    disc(black, x, cy, z + 0.072, radius * 0.51, 0.016);
  }
  switch (kind) {
    case "sled":
      for (const x of [-0.34, -0.053, 0.053, 0.34]) {
        box(graphite, x, y, z + 0.023, 0.04, dy * 0.84, 0.042);
        box(accent, x, y - 0.1, z + 0.048, 0.022, 0.046, 0.01);
      }
      break;
    case "coldplate":
      for (const side of [-1, 1]) {
        const x = side * 0.32,
          c = side === 1 ? red : blue;
        for (const offset of [-0.12, 0.12]) port(x, y + offset, c, 0.044);
        cable(c, 0.019, [
          [x, y + 0.12, z + 0.065],
          [x, y + 0.11, z + 0.124],
          [side * 0.26, y, z + 0.152],
          [x, y - 0.11, z + 0.124],
          [x, y - 0.12, z + 0.065],
        ]);
      }
      break;
    case "node":
    case "rectifier":
      for (let i = 0; i < (kind === "node" ? 5 : 4); i++) {
        const x = ((i + 0.5) * 0.784) / (kind === "node" ? 5 : 4) - 0.392;
        if (kind === "node") {
          disc(aluminum, x, y + 0.01, z + 0.02, 0.032, 0.032);
          disc(black, x, y + 0.01, z + 0.04, 0.022, 0.01);
          disc(accent, x, y + 0.01, z + 0.046, 0.011, 0.005);
          box(black, x, y - 0.06, z + 0.022, 0.078, 0.019, 0.03);
        } else {
          fan(x, y - 0.01, 0.071, z + 0.01);
        }
      }
      break;
    case "flash":
    case "linecard":
    case "plc": {
      const n = kind === "flash" ? 16 : kind === "plc" ? 10 : 8;
      for (let i = 0; i < n; i++) {
        const w = 0.784 / n,
          x = (i + 0.5) * w - 0.392;
        box(graphite, x - w * 0.47, y, z + 0.022, 0.008, dy - 0.02, 0.033);
        box(
          kind === "plc" ? "#398c78" : aluminum,
          x,
          y - dy / 2 + 0.036,
          z + 0.036,
          w * 0.72,
          0.021,
          0.053,
        );
        if (kind === "linecard")
          box(accent, x, top - 0.067, z + 0.036, w * 0.65, 0.019, 0.054);
      }
      break;
    }
    case "tape":
      for (const s of [-1, 1]) {
        box(graphite, 0.392 * s, y, z + 0.027, 0.036, dy - 0.024, 0.048);
        box(aluminum, 0.38 * s, y, z + 0.056, 0.008, dy - 0.036, 0.012);
        box(black, 0, y + s * (dy / 2 - 0.024), z + 0.021, 0.81, 0.028, 0.038);
      }
      box(graphite, 0, y + 0.08, z + 0.08, 0.79, 0.04, 0.055);
      box(aluminum, -0.16, y + 0.08, z + 0.119, 0.14, 0.134, 0.036, 0.01);
      box(black, -0.16, y + 0.08, z + 0.145, 0.105, 0.077, 0.021);
      box(accent, -0.16, y + 0.08, z + 0.159, 0.078, 0.013, 0.009);
      break;
    case "drawer":
      handle(-0.25, 0.18);
      handle(0.25, 0.18);
      for (const side of [-1, 1])
        box(accent, side * 0.39, y, z + 0.014, 0.009, dy * 0.79, 0.018);
      break;
    case "optic":
      for (let i = 0; i < 12; i++) {
        const x = (i - 5.5) * 0.0648;
        box(graphite, x, y - 0.009, z + 0.019, 0.054, 0.032, 0.031);
        box(
          i % 3 ? accent : blue,
          x,
          y - 0.009,
          z + 0.038,
          0.033,
          0.016,
          0.012,
        );
      }
      break;
    case "patch":
      box(graphite, 0, y, z + 0.045, 0.78, 0.112, 0.071);
      for (let i = 0; i < 16; i++) {
        const x = (i - 7.5) * 0.0486;
        const color = [accent, "#f4b944", "#c1d9e8", "#16b49a"][
          Math.floor(i / 4)
        ];
        for (const s of [-1, 1])
          box(color, x, y + s * 0.113, z + 0.04, 0.024, 0.028, 0.074);
        cable(color, 0.009, [
          [x, y + 0.113, z + 0.056],
          [x, y + 0.084, z + 0.126],
          [x + 0.016, y, z + 0.145],
          [x, y - 0.084, z + 0.126],
          [x, y - 0.113, z + 0.056],
        ]);
      }
      for (let i = 0; i < 4; i++)
        box(black, (i - 1.5) * 0.1944, y, z + 0.154, 0.194, 0.033, 0.018);
      break;
    case "cells":
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.193;
        for (const s of [-1, 1])
          disc(
            s === 1 ? red : blue,
            x + s * 0.058,
            y - 0.081,
            z + 0.033,
            0.024,
            0.052,
          );
        if (i < 3)
          box("#ca8451", x + 0.0965, y - 0.081, z + 0.066, 0.101, 0.028, 0.018);
        box(black, x, y + 0.112, z + 0.027, 0.09, 0.024, 0.05);
      }
      break;
    case "transfer":
      for (const s of [-1, 1]) {
        const x = s * 0.234;
        disc(aluminum, x, y + 0.088, z + 0.044, 0.102, 0.08);
        disc(black, x, y + 0.088, z + 0.093, 0.084, 0.036);
        box(
          s === 1 ? blue : red,
          x,
          y + 0.088,
          z + 0.128,
          0.048,
          0.154,
          0.054,
          0.01,
        );
      }
      break;
    case "breaker":
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 12; i++) {
          const x = -0.34 + i * 0.06163,
            cy = top - ((127 + j * 208) * dy) / 700;
          box(black, x, cy, z + 0.019, 0.047, 0.032, 0.027);
          box(accent, x, cy + 0.007, z + 0.038, 0.044, 0.018, 0.015);
        }
      break;
    case "gauge":
      for (const x of [-0.259, 0, 0.259])
        ring(graphite, x, y, z + 0.025, 0.111, 0.012);
      break;
    case "coax":
      for (let j = 0; j < 8; j++) {
        const x = (j - 3.5) * 0.0955;
        port(x, y, "#c89751", 0.03);
        disc("#ecbd75", x, y, z + 0.083, 0.006, 0.016);
      }
      break;
    case "scope":
      for (const x of [0.257, 0.34])
        for (const t of [-1, 0, 1]) {
          const cy = y + t * dy * 0.218;
          disc(black, x, cy, z + 0.018, 0.034, 0.03);
          disc(aluminum, x, cy, z + 0.052, 0.027, 0.048);
          box(black, x, cy + 0.014, z + 0.078, 0.004, 0.018, 0.005);
        }
      break;
    case "clock":
    case "meter":
    case "console": {
      const width = kind === "meter" ? 0.408 : 0.78;
      const height = kind === "clock" ? dy - 0.076 : dy * 0.69;
      const cy = kind === "clock" ? y : y + 0.015 * dy;
      for (const s of [-1, 1]) {
        box(black, (s * width) / 2, cy, z + 0.02, 0.019, height, 0.024);
        box(
          black,
          0,
          cy + (s * height) / 2,
          z + 0.02,
          width + 0.019,
          0.019,
          0.024,
        );
      }
      break;
    }
    case "twinfan":
      for (const x of [-0.21, 0.21]) fan(x, y, 0.195, z + 0.015);
      break;
    case "louver":
    case "coil": {
      const n = Math.floor(dy / (kind === "coil" ? 0.032 : 0.056));
      for (let i = 0; i < n; i++)
        box(
          aluminum,
          0,
          top - ((i + 0.5) * dy) / n,
          z + 0.034,
          0.79,
          (dy / n) * 0.47,
          0.063,
        );
      if (kind === "coil")
        for (const s of [-1, 1]) {
          box(graphite, s * 0.255, y, z + 0.074, 0.027, dy, 0.036);
          box("#c3855c", s * 0.366, y, z + 0.086, 0.025, dy - 0.03, 0.045);
        }
      break;
    }
    case "manifold":
      for (const s of [-1, 1]) {
        const x = s * 0.24,
          color = s === 1 ? red : blue;
        box(aluminum, x, y, z + 0.071, 0.104, dy - 0.082, 0.112, 0.015);
        box(color, x, y, z + 0.13, 0.037, dy - 0.096, 0.009);
        for (let j = 0; j < 12; j++) {
          const cy = top - ((j + 0.5) * dy) / 12;
          disc(graphite, x, cy, z + 0.154, 0.04, 0.047);
          cable(color, 0.014, [
            [x, cy, z + 0.158],
            [x, cy, z + 0.219],
            [s * 0.165, cy - 0.026, z + 0.24],
            [s * 0.095, cy - 0.04, z + 0.16],
            [s * 0.095, cy - 0.04, z + 0.01],
          ]);
        }
      }
      break;
  }
}
