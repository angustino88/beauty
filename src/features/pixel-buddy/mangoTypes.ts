/**
 * Lab Mango art as prepared data. scripts/pixel-art/mango/build.mjs draws every frame once and
 * writes mangoData.ts; the app only decodes and paints it.
 */

/** Character sprites are 32 × 32 art pixels. */
export const SPRITE_SIZE = 32;
export const SCENE_WIDTH = 80;
export const SCENE_HEIGHT = 44;

export type MangoAnim =
  | 'idle' | 'wave' | 'cheer' | 'sleep' | 'look' | 'signature' | 'working' | 'oops'
  | 'walk' | 'search' | 'knock' | 'shakeNo' | 'wake' | 'ping' | 'carry' | 'peek' | 'plug' | 'love'
  | 'walkPlug' | 'keyGrab' | 'toss' | 'fix' | 'tapFoot' | 'point' | 'plugLook' | 'reachPlug' | 'tug'
  | 'stumbleBack' | 'noticePlug' | 'pushIn' | 'trip' | 'notice' | 'pickUp' | 'hop'
  | 'badgeTap' | 'badgeOk' | 'standHappy';

export type SceneName =
  // Errors and connection
  | 'notFound' | 'forbidden' | 'serverError' | 'offline' | 'backOnline' | 'session'
  // Lab operations
  | 'booked' | 'received' | 'deviceOffline' | 'alert' | 'maintenance' | 'keys'
  // Waiting and empty
  | 'empty' | 'loading' | 'sleep' | 'import' | 'imported'
  // Moments
  | 'notify' | 'signIn' | 'signingIn' | 'leaderboard';

/** [frame index, duration in ms, vertical offset] */
export type AnimFrame = readonly [frame: number, ms: number, dy: number];
/** [frame index, actor x, actor y, duration in ms, overlay behind the actor, overlay in front] */
export type SceneStep = readonly [frame: number, x: number, y: number, ms: number, back: number, front: number];

export interface MangoData {
  charPalette: Record<string, string>;
  scenePalette: Record<string, string>;
  /** Run-length encoded 32 × 32 grids, rows separated by "/". */
  frames: readonly string[];
  /** Scene pixels that change per step: "x,y,key" separated by spaces. Index 0 is empty. */
  overlays: readonly string[];
  /** Run-length encoded 80 × 44 grids, keyed by background name. */
  backgrounds: Record<string, string>;
  anims: Record<string, { label: string; frames: readonly AnimFrame[] }>;
  scenes: Record<string, { title: string; bg: string; loopStart: number; steps: readonly SceneStep[] }>;
}

/** A horizontal run of one colour: [x, y, width, css colour]. */
export type PixelRun = readonly [x: number, y: number, width: number, color: string];

/** "3o.5k" → "ooo.kkkkk" */
export function decodeRow(encoded: string): string {
  return encoded.replace(/(\d+)(\D)/g, (_, count: string, key: string) => key.repeat(Number(count)));
}

export function decodeGrid(encoded: string): string[] {
  return encoded.split('/').map(decodeRow);
}

/** Merges neighbouring pixels of one colour into runs, skipping "." and keys the palette lacks. */
export function gridRuns(rows: readonly string[], palette: Record<string, string>, ox = 0, oy = 0): PixelRun[] {
  const runs: PixelRun[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const key = row[x];
      const color = palette[key];
      if (key === '.' || !color) { x += 1; continue; }
      let end = x + 1;
      while (end < row.length && row[end] === key) end += 1;
      runs.push([ox + x, oy + y, end - x, color]);
      x = end;
    }
  });
  return runs;
}

export function overlayRuns(encoded: string, palette: Record<string, string>): PixelRun[] {
  if (!encoded) return [];
  return encoded.split(' ').flatMap((pixel) => {
    const [x, y, key] = pixel.split(',');
    const color = palette[key];
    return color ? [[Number(x), Number(y), 1, color] as const] : [];
  });
}

export interface PlaybackPosition {
  index: number;
  /** How many times playback has wrapped back to the loop start. */
  loops: number;
  /** Settled on the last step for good. */
  done: boolean;
}

/**
 * The position after the current step: the next step, or back to the loop start, or, once the
 * loop has played `maxLoops` times, settled on the last step.
 */
export function advance(position: PlaybackPosition, length: number, loopStart: number, maxLoops: number): PlaybackPosition {
  if (position.done) return position;
  if (position.index + 1 < length) return { ...position, index: position.index + 1 };
  if (position.loops >= maxLoops) return { index: length - 1, loops: position.loops, done: true };
  return { index: loopStart, loops: position.loops + 1, done: false };
}
