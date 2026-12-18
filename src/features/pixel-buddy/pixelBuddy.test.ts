import assert from 'node:assert/strict';
import test from 'node:test';
import data from './mangoData.ts';
import {
  SCENE_HEIGHT,
  SCENE_WIDTH,
  SPRITE_SIZE,
  decodeGrid,
  decodeRow,
  gridRuns,
  advance,
  overlayRuns,
  type MangoAnim,
  type SceneName,
} from './mangoTypes.ts';
import { CHEER_QUIPS, CLICK_QUIPS, isCheerWorthy, pickQuip } from './quips.ts';
import { parseCornerBuddyPreference, parsePixelBuddyPreference } from './buddyPrefs.ts';

const ANIMS: Record<MangoAnim, true> = {
  idle: true, wave: true, cheer: true, sleep: true, look: true, signature: true, working: true, oops: true,
  walk: true, search: true, knock: true, shakeNo: true, wake: true, ping: true, carry: true, peek: true,
  plug: true, love: true, walkPlug: true, keyGrab: true, toss: true, fix: true, tapFoot: true, point: true,
  plugLook: true, reachPlug: true, tug: true, stumbleBack: true, noticePlug: true, pushIn: true, trip: true,
  notice: true, pickUp: true, hop: true,
};
const SCENES: Record<SceneName, true> = {
  notFound: true, forbidden: true, serverError: true, offline: true, backOnline: true, session: true,
  booked: true, received: true, deviceOffline: true, alert: true, maintenance: true, keys: true,
  empty: true, loading: true, sleep: true, import: true, notify: true, signIn: true, leaderboard: true,
};

test('the generated data has exactly the animations and scenes the types name', () => {
  assert.deepEqual(Object.keys(data.anims).sort(), Object.keys(ANIMS).sort());
  assert.deepEqual(Object.keys(data.scenes).sort(), Object.keys(SCENES).sort());
});

test('decodeRow expands runs and leaves single keys alone', () => {
  assert.equal(decodeRow('3o.5k'), 'ooo.kkkkk');
  assert.equal(decodeRow('12.!'), '............!');
});

test('every frame is a 32 × 32 grid of known colours', () => {
  data.frames.forEach((encoded, index) => {
    const grid = decodeGrid(encoded);
    assert.equal(grid.length, SPRITE_SIZE, `frame ${index} rows`);
    for (const row of grid) {
      assert.equal(row.length, SPRITE_SIZE, `frame ${index} row "${row}"`);
      for (const key of row) assert.ok(key === '.' || key in data.charPalette, `frame ${index} key "${key}"`);
    }
  });
});

test('every background is 80 × 44 and every overlay pixel is inside the scene', () => {
  for (const [name, encoded] of Object.entries(data.backgrounds)) {
    const grid = decodeGrid(encoded);
    assert.equal(grid.length, SCENE_HEIGHT, `${name} rows`);
    for (const row of grid) assert.equal(row.length, SCENE_WIDTH, `${name} row`);
  }
  data.overlays.forEach((encoded, index) => {
    for (const [x, y] of overlayRuns(encoded, data.scenePalette)) {
      assert.ok(x >= 0 && x < SCENE_WIDTH && y >= 0 && y < SCENE_HEIGHT, `overlay ${index} pixel ${x},${y}`);
    }
  });
});

test('animations and scene steps point at frames and overlays that exist', () => {
  for (const [name, anim] of Object.entries(data.anims)) {
    assert.ok(anim.frames.length > 0, `${name} has frames`);
    for (const [frame, ms] of anim.frames) {
      assert.ok(frame >= 0 && frame < data.frames.length, `${name} frame ${frame}`);
      assert.ok(ms >= 50 && ms <= 2000, `${name} timing ${ms}`);
    }
  }
  for (const [name, scene] of Object.entries(data.scenes)) {
    assert.ok(scene.bg in data.backgrounds, `${name} background`);
    assert.ok(scene.loopStart >= 0 && scene.loopStart < scene.steps.length, `${name} loop start`);
    for (const [frame, , , , back, front] of scene.steps) {
      assert.ok(frame < data.frames.length && back < data.overlays.length && front < data.overlays.length, name);
    }
  }
});

test('each scene ends with the mango standing fully inside the picture', () => {
  // The last step is also the still picture shown with reduced motion.
  for (const [name, scene] of Object.entries(data.scenes)) {
    const [, x, y] = scene.steps[scene.steps.length - 1];
    assert.ok(x >= 0 && x + SPRITE_SIZE <= SCENE_WIDTH, `${name} x ${x}`);
    assert.ok(y >= -8 && y + SPRITE_SIZE <= SCENE_HEIGHT, `${name} y ${y}`);
  }
});

test('the offline scene pulls the plug once, then loops holding it', () => {
  const offline = data.scenes.offline;
  assert.ok(offline.loopStart > 0, 'has an intro');
  const introFrames = new Set(offline.steps.slice(0, offline.loopStart).map(([frame]) => frame));
  for (const frame of data.anims.tug.frames) assert.ok(introFrames.has(frame[0]), 'tug is in the intro');
  const loopFrames = new Set(offline.steps.slice(offline.loopStart).map(([frame]) => frame));
  for (const frame of data.anims.tug.frames) assert.ok(!loopFrames.has(frame[0]), 'tug is not in the loop');
});

test('gridRuns merges neighbouring pixels and skips empty ones', () => {
  const runs = gridRuns(['.oo.k', 'kk...'], { o: '#000', k: '#fff' }, 10, 20);
  assert.deepEqual(runs, [[11, 20, 2, '#000'], [14, 20, 1, '#fff'], [10, 21, 2, '#fff']]);
});

test('advance wraps to the loop start, then settles on the last step after maxLoops', () => {
  let position = { index: 0, loops: 0, done: false };
  const seen: number[] = [];
  for (let i = 0; i < 20 && !position.done; i += 1) {
    position = advance(position, 4, 2, 2);
    seen.push(position.index);
  }
  // Intro 0-1 once, loop 2-3 three times in all (first pass plus two repeats), then hold 3.
  assert.deepEqual(seen, [1, 2, 3, 2, 3, 2, 3, 3]);
  assert.equal(position.done, true);
  assert.deepEqual(advance(position, 4, 2, 2), position);
});

test('a one-shot (maxLoops 0) plays through once and settles', () => {
  let position = { index: 0, loops: 0, done: false };
  position = advance(position, 2, 0, 0);
  assert.deepEqual(position, { index: 1, loops: 0, done: false });
  position = advance(position, 2, 0, 0);
  assert.deepEqual(position, { index: 1, loops: 0, done: true });
});

test('pickQuip never repeats the previous line', () => {
  for (const random of [0, 0.25, 0.5, 0.99]) {
    const previous = CLICK_QUIPS[0];
    assert.notEqual(pickQuip(CLICK_QUIPS, previous, random), previous);
  }
  assert.equal(pickQuip(['Only'], 'Only', 0.7), 'Only');
  assert.ok(CHEER_QUIPS.includes(pickQuip(CHEER_QUIPS, null, 0.999)));
});

test('the mango cheers saves and bookings, not deletes or cancels', () => {
  assert.equal(isCheerWorthy('Booking created'), true);
  assert.equal(isCheerWorthy('Goods received'), true);
  assert.equal(isCheerWorthy('Work entry deleted'), false);
  assert.equal(isCheerWorthy('Attachment removed'), false);
  assert.equal(isCheerWorthy('Booking cancelled'), false);
});

test('the mango is on unless the stored preference says off', () => {
  assert.equal(parsePixelBuddyPreference(null), true);
  assert.equal(parsePixelBuddyPreference('on'), true);
  assert.equal(parsePixelBuddyPreference('off'), false);
});

test('the corner buddy is off unless the user turned it on', () => {
  assert.equal(parseCornerBuddyPreference(null), false);
  assert.equal(parseCornerBuddyPreference('off'), false);
  assert.equal(parseCornerBuddyPreference('on'), true);
});
