import { printSurface } from "./printSurface.ts";

// Common 1,000-unit drawing grid across all three texture budgets.
function surface(width: number, height: number) {
  const { ctx, texture, canvas } = printSurface(width, (width * height) / 1000);
  ctx.scale(width / 1000, canvas.height / height);
  return { ctx, texture };
}

const palettes: Record<string, string[]> = {
  "ultrabook-13": ["#388bc6", "#fee1b1", "#4c9eb5", "#16396a", "#0a1a43"],
  "laptop-pro-16": ["#191549", "#f68aca", "#9058dd", "#423996", "#140d35"],
  "laptop-mobile-16": ["#07305b", "#44edff", "#0676ac", "#103577", "#071230"],
  "laptop-business-16": ["#340b26", "#ffd594", "#f44546", "#891537", "#230e26"],
  "laptop-slim-16": ["#092b3b", "#c8fdc7", "#12b999", "#056478", "#081e3a"],
};

const defaultPalette = palettes["ultrabook-13"];

// Original layered landscape without brand-specific cutouts or logos.
export function wallpaper(id: string, width: number) {
  const { ctx, texture } = surface(width, 620);
  const [sky, light, mid, shade, ink] = palettes[id] ?? defaultPalette;
  const wash = ctx.createLinearGradient(0, 0, 0, 460);
  wash.addColorStop(0, sky);
  wash.addColorStop(1, light);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 1000, 620);
  const sun = id === "laptop-mobile-16" || id === "ultrabook-13" ? 695 : 270;
  const halo = ctx.createRadialGradient(sun, 250, 60, sun, 250, 290);
  halo.addColorStop(0, "#fff5c656");
  halo.addColorStop(1, "#fff5c600");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 1000, 620);
  ctx.fillStyle = "#fff7df";
  ctx.beginPath();
  ctx.arc(sun, 250, 69, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const y = 290 + i * 43;
    const gradient = ctx.createLinearGradient(0, y - 95, 0, y + 100);
    gradient.addColorStop(0, i < 2 ? light : i < 5 ? mid : shade);
    gradient.addColorStop(1, i < 2 ? mid : i < 4 ? shade : ink);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-10, 650);
    for (let x = -10; x <= 1010; x += 2) {
      const slope = x / 180 + i * 1.7 + sun / 150;
      ctx.lineTo(
        x,
        y +
          Math.sin(slope) * 62 +
          Math.cos(x / 85 - i) * 24 +
          Math.sin(x / 37 + i) * 6,
      );
    }
    ctx.lineTo(1010, 650);
    ctx.fill();
    ctx.strokeStyle = "#fff6d762";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  return texture;
}

export function keyboard(id: string, width: number) {
  const { ctx, texture } = surface(width, 338);
  const pad = id === "laptop-mobile-16";
  const rows = [
    "esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ◉",
    "~ 1 2 3 4 5 6 7 8 9 0 - = delete",
    "tab Q W E R T Y U I O P [ ] |",
    'caps A S D F G H J K L : " return',
    "shift Z X C V B N M , . / shift",
    "ctrl fn meta alt _ alt ctrl ◀ ↕ ▶",
  ];
  const numeric = [
    "home end pg↑ pg↓",
    "num / * -",
    "7 8 9 +",
    "4 5 6 +",
    "1 2 3 ↵",
    "0 . ↵",
  ];
  ctx.fillStyle = "#090d14";
  ctx.fillRect(0, 0, 1000, 338);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const spans: Record<string, number> = {
    delete: 1.9,
    tab: 1.52,
    caps: 1.84,
    return: 2.2,
    shift: 2.45,
    _: 5.7,
    meta: 1.3,
    ctrl: 1.3,
  };
  function draw(line: string, row: number, start: number, extent: number) {
    const labels = line.split(" ");
    const lengths = labels.map((label) => spans[label] ?? 1);
    const step = extent / lengths.reduce((a, b) => a + b);
    const y = 6 + row * 55;
    let x = start;
    labels.forEach((label, i) => {
      const w = step * lengths[i];
      ctx.beginPath();
      ctx.roundRect(x + 3, y, w - 6, 49, 6);
      ctx.fillStyle = "#242830";
      ctx.fill();
      ctx.strokeStyle = "#444853";
      ctx.stroke();
      ctx.fillStyle = "#f2f5fa";
      ctx.font = (label.length > 1 ? "13" : "19") + "px sans-serif";
      if (label !== "_") ctx.fillText(label, x + w / 2, y + 24, w - 10);
      x += w;
    });
  }
  rows.forEach((line, i) => {
    draw(line, i, 4, pad ? 770 : 992);
    if (pad) draw(numeric[i], i, 784, 212);
  });
  return texture;
}
