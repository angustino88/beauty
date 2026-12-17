/**
 * Pip, the Lab Mango pixel buddy: a round lab sprout with safety goggles pushed up on its forehead.
 *
 * Each pose is a 16 × 16 grid of palette keys. `.` is transparent. Poses are built from the base
 * sprite plus a short list of pixel changes, so every pose keeps the same silhouette.
 */

export const SPRITE_SIZE = 16;

/** Palette keys used in the grids. Colours live in PixelBuddy.module.css so both themes can tune them. */
export const PALETTE = {
  o: 'outline',
  b: 'body',
  h: 'highlight',
  s: 'shade',
  g: 'goggle',
  l: 'lens',
  L: 'shine',
  w: 'eye',
  k: 'ink',
  c: 'cheek',
  m: 'mouth',
  t: 'tongue',
  f: 'leaf',
} as const;

export type PixelKey = keyof typeof PALETTE;
export type PaletteName = (typeof PALETTE)[PixelKey];

export type BuddyPose =
  | 'idle'
  | 'blink'
  | 'waveA'
  | 'waveB'
  | 'cheer'
  | 'sleep'
  | 'confused'
  | 'dizzy'
  | 'shrug';

const BASE: readonly string[] = [
  '......ff........',
  '.....ffo........',
  '.......o........',
  '....oooooooo....',
  '...ohhbbbbbbo...',
  '..oggggggggggo..',
  '..ogLlgbbgLlgo..',
  '..oggggbbggggo..',
  '.obbbbbbbbbbbbo.',
  '.obbwkbbbbwkbbo.',
  '.obbkkbbbbkkbbo.',
  '.obccbmbbmbccbo.',
  '.obbbbbmmbbbbso.',
  '..osbbbbbbbbso..',
  '...oooooooooo...',
  '....oo....oo....',
];

type Patch = readonly [row: number, col: number, key: PixelKey | '.'];

function withPixels(base: readonly string[], patches: readonly Patch[]): string[] {
  const rows = base.map((row) => row.split(''));
  for (const [row, col, key] of patches) rows[row][col] = key;
  return rows.map((row) => row.join(''));
}

const CLOSED_EYES: Patch[] = [
  [9, 4, 'b'], [9, 5, 'b'], [10, 4, 'k'], [10, 5, 'k'],
  [9, 10, 'b'], [9, 11, 'b'], [10, 10, 'k'], [10, 11, 'k'],
];

const HAPPY_EYES: Patch[] = [
  [9, 4, 'k'], [9, 5, 'k'], [10, 4, 'b'], [10, 5, 'b'], [10, 3, 'k'], [10, 6, 'k'],
  [9, 10, 'k'], [9, 11, 'k'], [10, 10, 'b'], [10, 11, 'b'], [10, 9, 'k'], [10, 12, 'k'],
];

const OPEN_MOUTH: Patch[] = [
  [11, 6, 'm'], [11, 7, 'm'], [11, 8, 'm'], [11, 9, 'm'], [12, 7, 't'], [12, 8, 't'],
];

export const POSES: Record<BuddyPose, readonly string[]> = {
  idle: BASE,
  blink: withPixels(BASE, CLOSED_EYES),
  // Right arm up, then tilted: two frames make the wave.
  waveA: withPixels(BASE, [[8, 15, 'o'], [7, 15, 'o'], [6, 15, 'o'], ...OPEN_MOUTH]),
  waveB: withPixels(BASE, [[9, 15, 'o'], [8, 15, 'o'], [7, 14, 'o'], [6, 14, 'o'], ...OPEN_MOUTH]),
  cheer: withPixels(BASE, [
    ...HAPPY_EYES,
    ...OPEN_MOUTH,
    // Both arms up: \o/
    [7, 1, 'o'], [6, 0, 'o'], [5, 0, 'o'],
    [7, 14, 'o'], [6, 15, 'o'], [5, 15, 'o'],
  ]),
  sleep: withPixels(BASE, [...CLOSED_EYES, [11, 6, 'b'], [11, 9, 'b']]),
  // Pupils look up and to the side, mouth turns into a puzzled smirk.
  confused: withPixels(BASE, [
    [9, 4, 'k'], [9, 5, 'w'], [10, 4, 'w'], [10, 5, 'w'],
    [9, 10, 'k'], [9, 11, 'w'], [10, 10, 'w'], [10, 11, 'w'],
    [11, 6, 'b'], [11, 9, 'm'], [12, 7, 'm'], [12, 8, 'm'],
  ]),
  // X eyes and a wobbly mouth, for when the server falls over.
  dizzy: withPixels(BASE, [
    [8, 3, 'k'], [8, 5, 'k'], [9, 4, 'k'], [9, 5, 'b'], [10, 3, 'k'], [10, 4, 'b'], [10, 5, 'k'],
    [8, 10, 'k'], [8, 12, 'k'], [9, 10, 'b'], [9, 11, 'k'], [10, 10, 'k'], [10, 11, 'b'], [10, 12, 'k'],
    [11, 6, 'm'], [11, 7, 'b'], [11, 8, 'm'], [11, 9, 'b'], [12, 7, 'm'], [12, 8, 'b'], [12, 9, 'm'],
  ]),
  // Half-closed eyes, flat mouth, both hands out: "not allowed, sorry".
  shrug: withPixels(BASE, [
    [9, 4, 'b'], [9, 5, 'b'], [9, 10, 'b'], [9, 11, 'b'],
    [11, 6, 'b'], [11, 9, 'b'], [12, 6, 'm'], [12, 9, 'm'],
    [9, 0, 'o'], [10, 0, 'o'], [9, 15, 'o'], [10, 15, 'o'],
  ]),
};

export interface PixelRun {
  x: number;
  y: number;
  width: number;
  color: PaletteName;
}

/** Merges same-colour neighbours in each row into one run, so a pose renders as ~60 rects instead of ~200. */
export function toRuns(grid: readonly string[]): PixelRun[] {
  const runs: PixelRun[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const key = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === key) end += 1;
      if (key !== '.') {
        runs.push({ x, y, width: end - x, color: PALETTE[key as PixelKey] });
      }
      x = end;
    }
  });
  return runs;
}
