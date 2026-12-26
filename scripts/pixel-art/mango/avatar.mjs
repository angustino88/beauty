// Writes the chat assistant's pixel portrait from the mango sprite:
//   public/mango-avatar.svg     head and shoulders, idle
//   public/mango-avatar-hi.svg  the same crop, smiling with a hand up (shown on hover)
//   public/mango-avatar-<season>.svg, mango-avatar-<season>-hi.svg  both again, dressed for each season
//   node scripts/pixel-art/mango/avatar.mjs
// SVG with crispEdges keeps the pixels sharp at any size, and the files are a few KB.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ANIMS, PAL } from './engine.mjs';
import { OUTFITS } from './outfits.mjs';

// Head and shoulders: 24 x 24 art pixels out of the 32 x 32 frame.
const CROP = { x: 4, y: 0, size: 24 };

// Below the chin only the collar stays: the arms would show as stubs at the circle's edge.
const inBust = (x, y) => y < 20 || (x >= 8 && x <= 25);

/** Every pixel's colour, by "x,y". A hat's outline can reach row -1. */
function pixels(rows, outfit) {
  const out = new Map();
  const palette = { ...PAL, ...outfit?.palette };
  const [dx, dy] = rows.head;
  const [x0, y0, x1, y1] = outfit?.hide ?? [0, 0, -1, -1];
  const hidden = (x, y) => x >= x0 + dx && x <= x1 + dx && y >= y0 + dy && y <= y1 + dy;
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (palette[c] && !hidden(x, y)) out.set(`${x},${y}`, palette[c]); }));
  const paint = (runs, ox, oy) => runs.forEach(([x, y, w, color]) => {
    for (let i = 0; i < w; i++) out.set(`${x + ox + i},${y + oy}`, color);
  });
  if (outfit) { paint(outfit.neck, dx, 0); paint(outfit.head, dx, dy); }
  return out;
}

function svg(grid, outfit) {
  const colors = pixels(grid, outfit);
  const top = CROP.y - (outfit ? 1 : 0);
  const at = (x, y) => (inBust(CROP.x + x, top + y) ? colors.get(`${CROP.x + x},${top + y}`) : undefined);
  const rects = [];
  for (let y = 0; y < CROP.size; y++) {
    let x = 0;
    while (x < CROP.size) {
      const color = at(x, y);
      if (!color) { x++; continue; }
      let w = 1;
      while (x + w < CROP.size && at(x + w, y) === color) w++;
      rects.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${color}"/>`);
      x += w;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CROP.size}" height="${CROP.size}" viewBox="0 0 ${CROP.size} ${CROP.size}" shape-rendering="crispEdges">${rects.join('')}</svg>\n`;
}

const out = (name) => fileURLToPath(new URL(`../../../public/${name}`, import.meta.url));
const idle = ANIMS.idle.frames[0];
const hi = ANIMS.wave.frames[1];
writeFileSync(out('mango-avatar.svg'), svg(idle.g));
writeFileSync(out('mango-avatar-hi.svg'), svg(hi.g));
for (const [season, outfit] of Object.entries(OUTFITS)) {
  writeFileSync(out(`mango-avatar-${season}.svg`), svg(idle.g, outfit));
  writeFileSync(out(`mango-avatar-${season}-hi.svg`), svg(hi.g, outfit));
}
console.log(`wrote mango-avatar.svg, mango-avatar-hi.svg and ${Object.keys(OUTFITS).length} seasons`);
