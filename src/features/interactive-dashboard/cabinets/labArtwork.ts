import { printSurface } from "./printSurface.ts";

// Layout uses a 1000-unit wide printable surface, independent of texture density.
export function artwork(height: number, width: number) {
  const { canvas, ctx, texture } = printSurface(width, (width * height) / 1000);
  ctx.scale(canvas.width / 1000, canvas.height / height);
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function print(
    text: string,
    x: number,
    y: number,
    size: number,
    color = "#eef6ff",
    width = 1000 - x,
  ) {
    ctx.fillStyle = color;
    ctx.font = "bold " + size + "px monospace";
    ctx.fillText(text, x, y, width);
  }
  function line(points: number[][], color: string, width = 2) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function via(x: number, y: number, radius: number) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = "#10272b";
    ctx.fill();
    ctx.lineWidth = radius * 0.55;
    ctx.strokeStyle = "#e3bd72";
    ctx.stroke();
  }
  return { rect, print, line, via, texture };
}
export type Artwork = ReturnType<typeof artwork>;

export function display(
  art: Artwork,
  id: string,
  accent: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const { rect, print, line } = art;
  rect(x - 7, y - 7, w + 14, h + 14, "#101923");
  rect(x, y, w, h, "#041525");
  const mint = "#6bffbe",
    amber = "#ffe272";
  const plot =
    id === "dso" || id === "spectrum" || id === "awg" || id === "smu";
  const label: Record<string, string> = {
    dso: "CH1   500 mV     1.00 ms/div",
    spectrum: "RF   100 kHz / DIV",
    awg: "CH1   SINE    1.000 kHz",
    smu: "I / V   SWEEP",
    dmm: "DCV     AUTO RANGE",
    lcr: "SERIES   1.00 kHz",
    eload: "CC   CURRENT SINK",
    psu: "TRACKING   SERIES",
    bms: "CELL MONITOR",
  };
  print(label[id], x + 12, y + 26, 18, accent, w - 72);
  print("● RUN", x + w - 57, y + 25, 14, mint);
  rect(x + 10, y + 34, w - 20, 1.5, "#32617e");
  if (plot) {
    const pw = w * 0.79,
      ph = h - 70;
    for (let i = 0; i <= 10; i++)
      rect(x + 12 + (pw * i) / 10, y + 42, 1, ph, "#305166");
    for (let i = 0; i <= 6; i++)
      rect(x + 12, y + 42 + (ph * i) / 6, pw, 1, "#305166");
    // Minor time and amplitude divisions stay sharp at close zoom.
    for (let k = 1; k < 50; k++) {
      const tx = x + 12 + (pw * k) / 50;
      const tick = k % 5 ? 2 : 4;
      rect(tx, y + 42 + ph / 2 - tick, 0.85, tick * 2, "#6893a6");
    }
    for (let k = 1; k < 30; k++) {
      const ty = y + 42 + (ph * k) / 30;
      rect(x + 12 + pw / 2 - 2, ty, 4, 0.85, "#6893a6");
    }
    const traces = id === "dso" ? [amber, accent, mint] : [accent];
    traces.forEach((color, i) => {
      const samples = Math.ceil(pw * 4);
      const points = Array.from({ length: samples + 1 }, (_, k) => {
        const t = k / samples,
          a = t * Math.PI * 8;
        let v = 0.5 - 0.37 * Math.sin(a);
        if (id === "dso")
          v = [
            0.21 - 0.14 * Math.sin(a),
            0.52 - 0.095 * Math.sign(Math.sin(a * 2)),
            0.82 - 0.11 * ((t * 7) % 1),
          ][i];
        if (id === "spectrum")
          v =
            0.92 -
            0.09 * Math.abs(Math.sin(t * 700) * Math.cos(t * 651)) -
            0.74 * Math.exp(-((t - 0.43) ** 2) * 2100) -
            0.32 * Math.exp(-((t - 0.76) ** 2) * 2700);
        if (id === "smu") v = 0.92 - 0.86 * t ** 4;
        return [x + 12 + t * pw, y + 42 + ph * v];
      });
      line(points, color, 2.8);
    });
    const readout =
      id === "spectrum"
        ? ["PEAK", "-15 dB", "SPAN", "1 MHz"]
        : id === "smu"
          ? ["SOURCE", "5 V", "LIMIT", "20 mA"]
          : ["FREQ", "1 kHz", "VPP", "2.5 V"];
    readout.forEach((s, i) =>
      print(
        s,
        x + w * 0.84,
        y + 52 + i * ph * 0.24,
        14,
        i % 2 ? amber : "#98bccc",
        w * 0.15,
      ),
    );
    print(
      "T   0.000 s     •     SAMPLE",
      x + 13,
      y + h - 8,
      14,
      "#b7cfe4",
      w * 0.76,
    );
  } else if (id === "psu" || id === "bms") {
    const n = id === "psu" ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const row = (h - 41) / n;
      const cy = y + 36 + (i + 0.8) * row,
        c = [amber, accent, mint, "#f996bc"][i];
      const size = Math.min(26, row * 0.85);
      print("CH" + (i + 1), x + 13, cy, size * 0.8, c);
      print(
        (id === "psu" ? [3.3, 5, 12][i] : 3.81 + i * 0.012).toFixed(3) + " V",
        x + w * 0.22,
        cy,
        size,
        c,
      );
      print(
        "0." + (125 + 25 * i) + " A",
        x + w * 0.63,
        cy,
        size * 0.89,
        "white",
      );
    }
  } else {
    const [value, sub] =
      id === "dmm"
        ? ["+3.301245 V", "NPLC   10     •     10 V"]
        : id === "lcr"
          ? [" 47.028 µH", "Q   86.24    Rs   0.3 Ω"]
          : [" 2.000 A", "12.04 V       24.08 W"];
    print(value, x + 14, y + h * 0.62, h * 0.35, accent, w - 28);
    print(sub, x + 18, y + h - 16, 18, "#bfdaeb", w - 36);
  }
}
