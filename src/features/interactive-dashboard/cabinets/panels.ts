import { printSurface, printWidth } from "./printSurface.ts";
import { unitCount, type Cabinet, type Panel } from "./catalog.ts";

// Use a single mipmapped print for the entire front. Draw in 1,000 px by
// 70 px/U coordinates so port spacing stays constant on shorter cabinets.
export function panelMap(
  model: Pick<Cabinet, "id" | "family" | "banks" | "accent">,
  width: number,
  single = false,
) {
  const height = single
    ? width * 0.07 * unitCount(model)
    : width === printWidth.room
      ? 1024
      : 4096;
  const { canvas, ctx, texture } = printSurface(width, height);
  ctx.scale(canvas.width / 1000, canvas.height / (70 * unitCount(model)));
  const dark = "#0b1118";
  const edge = "#81909f";
  const { accent } = model;
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string | CanvasGradient | CanvasPattern,
  ) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function plate(x: number, y: number, w: number, h: number, light = false) {
    const gradient = ctx.createLinearGradient(0, y, 0, y + h);
    gradient.addColorStop(0, light ? "#dce3e9" : "#525f6c");
    gradient.addColorStop(0.25, light ? "#99a9b7" : "#323d49");
    gradient.addColorStop(1, light ? "#738395" : "#202934");
    rect(x, y, w, h, gradient);
    rect(x, y, w, 2, light ? "white" : edge);
    rect(x, y + h - 4, w, 4, dark);
  }
  function text(
    label: string,
    x: number,
    y: number,
    size: number,
    color = "#dbe5ee",
  ) {
    ctx.font = "bold " + size + "px monospace";
    ctx.fillStyle = color;
    ctx.fillText(label, x, y, Math.max(1, 955 - x));
  }
  const tile = document.createElement("canvas");
  const density = Math.max(1, Math.ceil(width / 1000));
  tile.width = 24 * density;
  tile.height = 20 * density;
  const dots = tile.getContext("2d");
  if (!dots) throw new Error("Could not allocate the grille pattern.");
  dots.scale(density, density);
  for (const [x, y] of [
    [6, 5],
    [18, 15],
  ]) {
    dots.beginPath();
    dots.arc(x, y, 4.6, 0, 2 * Math.PI);
    dots.fillStyle = "#060a11";
    dots.fill();
    dots.strokeStyle = "#576371";
    dots.stroke();
  }
  const grillePattern = ctx.createPattern(tile, "repeat");
  if (!grillePattern) throw new Error("Could not create the grille pattern.");
  const grille: CanvasPattern = grillePattern;
  grille.setTransform(new DOMMatrix().scale(1 / density));

  function panel(kind: Panel, h: number, index: number) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 1000, h);
    ctx.clip();
    rect(0, 0, 1000, h, dark);
    plate(4, 3, 992, h - 7, kind === "switch" || kind === "pump");
    for (const x of [20, 980]) {
      for (const y of [16, h - 20]) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fillStyle = edge;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        rect(x - 4.5, y - 1, 9, 2, dark);
        rect(x - 1, y - 4.5, 2, 9, dark);
      }
    }
    const tag =
      model.id.toUpperCase() + " / " + String(index + 1).padStart(2, "0");
    switch (kind) {
      case "disk":
      case "blade":
      case "server": {
        const rows = kind === "disk" ? 4 : 1;
        const cols = kind === "blade" ? 12 : kind === "disk" ? 4 : 3;
        const w = (kind === "server" ? 648 : 896) / cols;
        const dy = (h - 20) / rows;
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < cols; i++) {
            const x = 52 + i * w,
              y = 9 + j * dy;
            rect(x, y, w, dy, dark);
            plate(x + 4, y + 4, w - 8, dy - 6);
            rect(x + 9, y + 11, w - 22, dy - 26, grille);
            rect(x + 9, y + 9, 13, dy - 24, "#090f17");
            rect(x + 11, y + 11, 9, 9, "#72ffae");
            rect(x + w - 32, y + 10, 17, dy - 25, edge);
            rect(x + w - 32, y + dy - 29, 17, 12, accent);
            if (kind === "disk" || kind === "server") {
              rect(x + 26, y + dy - 25, 34, 14, "#121d28");
              text(
                String(j * cols + i + 1).padStart(2, "0"),
                x + 34,
                y + dy - 14,
                12,
              );
            }
            if (kind === "blade")
              text(String(i + 1).padStart(2, "0"), x + 15, y + 60, 24);
          }
        if (kind === "server") {
          rect(720, 14, 220, h - 30, grille);
          rect(730, 30, 190, 50, "#16202a");
          text(tag, 744, 61, 19);
          rect(735, 89, 46, 10, accent);
          rect(794, 89, 12, 10, "#75ffbd");
        }
        break;
      }
      case "fiber":
      case "switch":
        for (let row = 0; row < 2; row++)
          for (let i = 0; i < 24; i++) {
            const x = 50 + 35 * i + 10 * Math.floor(i / 6),
              y = h / 2 + (row - 1) * 25 - 2;
            rect(x, y, 33, 25, kind === "fiber" ? "#009caa" : "#394550");
            rect(x + 3, y + 3, 26, 17, dark);
            if (kind === "switch") {
              rect(x + 11, y + 15, 10, 4, "#293948");
              for (let k = 0; k < 8; k++)
                rect(x + 5 + k * 3, y + 4, 1.5, 6, "#e7bd6c");
            } else {
              for (const dx of [6, 18]) {
                rect(x + dx, y + 5, 9, 13, "#16869c");
                rect(x + dx + 2, y + 7, 5, 9, dark);
              }
            }
            if ((i + row + index) % 3) rect(x + 3, y + 19, 8, 4, "#84ff93");
            if (!row && h > 100) text(String(i + 1), x + 2, y - 7, 13, dark);
          }
        if (h > 100)
          text(tag, 48, h - 14, 14, kind === "fiber" ? "white" : dark);
        break;
      case "console":
      case "meter": {
        const large = kind === "console";
        const w = large ? 850 : 428,
          x = 500 - w / 2,
          y = h * 0.18;
        rect(42, 20, 916, h - 48, grille);
        rect(x - 24, y - 28, w + 48, h * 0.61 + 56, "#050b10");
        rect(x, y, w, h * 0.61, "#123753");
        text(large ? "SYSTEM CONSOLE" : tag, x + 24, y + 47, 28, "white");
        for (let i = 0; i < 7; i++) {
          rect(x + 26, y + 68 + i * h * 0.057, w - 50, h * 0.032, "#265374");
          rect(
            x + 26,
            y + 68 + i * h * 0.057,
            (w - 50) * (0.24 + ((i * 7) % 5) * 0.14),
            h * 0.032,
            i % 2 ? "#489bdb" : accent,
          );
        }
        break;
      }
      case "node":
      case "sled":
      case "rectifier":
      case "flash":
      case "linecard":
      case "plc": {
        const slots = {
          node: 5,
          sled: 2,
          rectifier: 4,
          flash: 16,
          linecard: 8,
          plc: 10,
        }[kind];
        const w = 904 / slots;
        for (let i = 0; i < slots; i++) {
          const x = 48 + w * i;
          const light = kind === "plc" || kind === "rectifier";
          plate(x + 2, 12, w - 5, h - 24, light);
          rect(
            x + 4,
            22,
            w - 10,
            12,
            i % 3 === 2 && kind === "plc" ? "#ff9f38" : accent,
          );
          text(
            String(i + 1).padStart(2, "0"),
            x + 10,
            58,
            19,
            light ? dark : "white",
          );
          if (kind === "linecard") {
            for (let row = 0; row < 12; row++) {
              const y = 100 + (row * (h - 182)) / 12;
              rect(x + 20, y, w - 40, 49, edge);
              rect(x + 25, y + 4, w - 50, 39, dark);
              rect(x + 29, y + 9, 12, 24, "#00b59a");
              rect(x + w - 17, y + 16, 9, 9, "#b9ff7b");
            }
          } else if (kind === "plc") {
            rect(x + 6, 80, w - 13, h - 135, "#223343");
            for (let j = 0; j < 8; j++) {
              text("I" + j, x + 16, 113 + j * 39, 15);
              rect(
                x + 49,
                98 + j * 39,
                14,
                14,
                (j + i) % 3 ? "#72fda8" : "#56616c",
              );
            }
          } else {
            rect(x + 9, 69, w - 20, h - 102, grille);
            if (kind === "sled") {
              for (let j = 0; j < 4; j++) {
                plate(x + 54, 86 + j * 76, w - 108, 68);
                rect(x + 76, 109 + j * 76, w - 152, 24, dark);
                rect(x + 80, 114 + j * 76, 26, 14, accent);
              }
            }
          }
          rect(x + w - 24, h - 49, 12, 15, "#79ecb3");
        }
        break;
      }
      case "optic":
      case "patch": {
        const ports = kind === "optic" ? 12 : 16;
        for (const y of kind === "optic" ? [44] : [52, h - 106]) {
          for (let i = 0; i < ports; i++) {
            const w = 896 / ports,
              x = 52 + i * w;
            text("" + (i + 1), x + 10, y - 7, 16);
            plate(x, y, w - 4, 56, true);
            rect(x + 5, y + 5, w - 14, 38, dark);
            if (kind === "optic") {
              rect(x + 11, y + 10, 19, 26, accent);
              rect(x + 36, y + 10, 19, 26, "#268aab");
            }
            rect(x + 6, y + 45, w - 16, 5, "#a3ef83");
          }
        }
        if (kind === "patch") rect(48, 136, 904, 146, grille);
        text(tag, 55, h - 19, 15);
        break;
      }
      case "tape": {
        rect(58, 28, 884, h - 56, dark);
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 8; j++) {
            const x = 78 + i * 143,
              y = 68 + j * 116;
            plate(x, y, 132, 105);
            rect(
              x + 10,
              y + 12,
              112,
              25,
              ["#e78453", "#6598e4", accent][(i + j) % 3],
            );
            rect(x + 10, y + 43, 112, 44, "#e6e7d5");
            for (let k = 0; k < 24; k++)
              rect(x + 15 + k * 4, y + 49, 1 + ((k * i + j) % 3), 20, dark);
            text("LTO " + index + i + j, x + 20, y + 84, 15, dark);
          }
        rect(64, 38, 872, h - 76, "#132c4e66");
        text("MEDIA BAY   " + index, 70, 51, 17, "white");
        break;
      }
      case "drawer":
      case "coldplate":
      case "cells": {
        rect(44, 24, 912, h - 58, grille);
        if (kind === "cells") {
          for (let i = 0; i < 4; i++) {
            const x = 60 + i * 222;
            plate(x, 45, 210, h - 100);
            rect(x + 10, 116, 190, 10, accent);
            text("DC", x + 30, 218, 38);
            text("B" + index + "-" + (i + 1), x + 30, 256, 18);
            text("−           +", x + 22, 96, 21);
          }
        } else {
          rect(48, h * 0.38, 904, h * 0.24, "#111820");
          text(tag, 336, h * 0.526, 32);
          for (let i = 0; i < 6; i++)
            rect(348 + i * 26, h * 0.56, 16, 9, i === 4 ? "#fff" : accent);
        }
        break;
      }
      case "scope":
      case "clock":
      case "transfer": {
        const scope = kind === "scope";
        const w = scope ? 644 : 856;
        rect(56, 40, w + 26, h - 80, dark);
        rect(69, 53, w, h - 106, "#061d2b");
        if (kind === "clock") {
          text("TIME REFERENCE     /     UTC", 128, 129, 28);
          text("12:00:00", 128, 275, 146, accent);
          text("OSC   •   PPS     /     SYNC", 128, 332, 22);
        } else if (kind === "transfer") {
          for (const x of [230, 770]) {
            text("INPUT " + (x === 230 ? "A" : "B"), x - 102, 170, 46);
            rect(x - 6, 218, 12, h * 0.39, accent);
          }
          rect(224, h * 0.58, 552, 12, accent);
          rect(494, h * 0.58, 12, h * 0.2, accent);
          text("OUTPUT", 414, h * 0.86, 48);
        } else {
          for (let x = 80; x < 704; x += 32) rect(x, 86, 1, h - 172, "#28455d");
          for (let y = 86; y < h - 80; y += 32) rect(80, y, 624, 1, "#28455d");
          for (let j = 0; j < 2; j++) {
            ctx.beginPath();
            for (let x = 0; x < 618; x++) {
              const a = x * 0.035 * (index + 1);
              ctx.lineTo(
                84 + x,
                h * (0.33 + 0.29 * j) +
                  h * 0.105 * (j ? Math.sign(Math.sin(a)) : Math.sin(a)),
              );
            }
            ctx.lineWidth = 4;
            ctx.strokeStyle = j ? "#62d4ff" : accent;
            ctx.stroke();
          }
          text("CH1   5V    CH2   2V    100 µs", 94, 81, 19, accent);
          text("LEVEL     TIME", 772, 91, 19);
        }
        break;
      }
      case "coax":
      case "gauge":
        plate(40, 14, 920, h - 28, true);
        if (kind === "gauge") {
          for (const x of [202, 500, 798]) {
            for (const [r, c] of [
              [128, dark],
              [117, "#c8d6da"],
              [110, "#f2f5ef"],
            ] as const) {
              ctx.beginPath();
              ctx.arc(x, h / 2, r, 0, 2 * Math.PI);
              ctx.fillStyle = c;
              ctx.fill();
            }
            ctx.save();
            ctx.translate(x, h / 2);
            for (let k = 0; k <= 40; k++) {
              ctx.save();
              ctx.rotate((k - 20) * 0.114);
              rect(-2, -100, 4, k % 5 ? 9 : 18, k > 32 ? "#b22e28" : dark);
              ctx.restore();
            }
            ctx.rotate((x - 580) * 0.0025 + index * 0.12);
            rect(-3, -80, 6, 96, "#c7312f");
            ctx.restore();
            text(
              model.family === "Cooling" ? "bar" : "VAC",
              x - 23,
              h / 2 + 60,
              22,
              dark,
            );
          }
        } else {
          for (let j = 0; j < 8; j++)
            text("OUT " + (j + 1), 86 + j * 110, 56, 17, dark);
          text(tag, 62, h - 32, 18, dark);
        }
        break;
      case "breaker":
        for (let j = 0; j < 3; j++)
          for (let i = 0; i < 12; i++) {
            const x = 74 + i * 71,
              y = 56 + j * 208;
            plate(x, y, 68, 188, true);
            rect(x + 8, y + 45, 52, 91, dark);
            rect(x + 9, y + 54, 50, 33, accent);
            text(String(i + 1), x + 16, y + 158, 18, dark);
          }
        text(tag, 56, 32, 21);
        break;
      case "pump":
        rect(46, 42, 908, h - 90, grille);
        text(tag, 56, 32, 21, dark);
        break;
      default:
        rect(44, 16, 912, h - 36, grille);
        if (kind === "gpu" || kind === "battery") {
          rect(46, h * 0.4, 908, h * 0.2, dark);
          rect(58, h * 0.45, 202, h * 0.1, accent);
          text(tag, 396, h * 0.53, 24);
          for (let i = 0; i < 5; i++)
            rect(730 + 22 * i, h * 0.47, 12, 12, "#80ffab");
        }
    }
    ctx.restore();
  }
  let index = 0;
  for (const [kind, count, units] of model.banks) {
    for (let i = 0; i < count; i++) {
      panel(kind, units * 70, index++);
      ctx.translate(0, units * 70);
    }
  }
  return texture;
}
