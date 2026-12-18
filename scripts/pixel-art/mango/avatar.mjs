// Writes the chat assistant's pixel portrait from the mango sprite:
//   public/mango-avatar.svg     head and shoulders, idle
//   public/mango-avatar-hi.svg  the same crop, smiling with a hand up (shown on hover)
//   node scripts/pixel-art/mango/avatar.mjs
// SVG with crispEdges keeps the pixels sharp at any size, and the files are a few KB.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ANIMS, PAL } from './engine.mjs';

// Head and shoulders: 24 x 24 art pixels out of the 32 x 32 frame.
const CROP = { x: 4, y: 0, size: 24 };

// Below the chin only the collar stays: the arms would show as stubs at the circle's edge.
const inBust = (x, y) => y < 20 || (x >= 8 && x <= 25);

function svg(grid) {
  const rects = [];
  for (let y = 0; y < CROP.size; y++) {
    const row = grid[CROP.y + y] ?? '';
    let x = 0;
    while (x < CROP.size) {
      const c = row[CROP.x + x];
      if (!c || !PAL[c] || !inBust(CROP.x + x, CROP.y + y)) { x++; continue; }
      let w = 1;
      while (row[CROP.x + x + w] === c && x + w < CROP.size && inBust(CROP.x + x + w, CROP.y + y)) w++;
      rects.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${PAL[c]}"/>`);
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
console.log('wrote mango-avatar.svg, mango-avatar-hi.svg');
