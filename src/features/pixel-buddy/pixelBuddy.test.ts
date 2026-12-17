import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PALETTE, POSES, SPRITE_SIZE, compose, toRuns } from './sprite.ts';
import { SCENES, SCENE_HEIGHT, SCENE_PALETTE, SCENE_WIDTH } from './scenes.ts';
import { CHEER_QUIPS, CLICK_QUIPS, isCheerWorthy, pickQuip } from './quips.ts';
import { parsePixelBuddyPreference } from './buddyPrefs.ts';

test('every pose is a full 32 × 32 grid of known palette keys', () => {
  for (const [name, grid] of Object.entries(POSES)) {
    assert.equal(grid.length, SPRITE_SIZE, `${name} rows`);
    for (const row of grid) {
      assert.equal(row.length, SPRITE_SIZE, `${name} row "${row}"`);
      for (const key of row) {
        assert.ok(key === '.' || key in PALETTE, `${name} uses unknown key "${key}"`);
      }
    }
  }
});

test('poses keep the same body: only eyes, mouth and arms change', () => {
  const base = POSES.idle;
  for (const [name, grid] of Object.entries(POSES)) {
    // The sprout, goggles and feet are identical in every pose.
    for (const row of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 29, 30, 31]) {
      assert.equal(grid[row], base[row], `${name} row ${row}`);
    }
  }
});

test('toRuns merges neighbouring pixels and covers every filled pixel once', () => {
  const runs = toRuns(POSES.idle);
  const filled = POSES.idle.join('').replace(/\./g, '').length;
  assert.equal(runs.reduce((sum, run) => sum + run.width, 0), filled);
  assert.ok(runs.length < filled / 2);
  assert.deepEqual(toRuns(['.oo.']), [{ x: 1, y: 0, width: 2, color: 'outline' }]);
});

test('compose keeps pixels under spaces and ignores pixels off the grid', () => {
  assert.deepEqual(compose(['....', '....'], [{ x: 1, y: 0, rows: ['k k', ' k '] }, { x: 3, y: 1, rows: ['kk'] }]), [
    '.k.k',
    '..kk',
  ]);
});

test('every scene is 80 × 44, uses known colours and leaves room for Pip', () => {
  for (const [name, scene] of Object.entries(SCENES)) {
    assert.equal(scene.rows.length, SCENE_HEIGHT, `${name} rows`);
    for (const row of scene.rows) {
      assert.equal(row.length, SCENE_WIDTH, `${name} row width`);
      for (const key of row) assert.ok(key === '.' || key in SCENE_PALETTE, `${name} uses unknown key "${key}"`);
    }
    assert.ok(scene.pip.x >= 0 && scene.pip.x + SPRITE_SIZE <= SCENE_WIDTH, `${name} Pip x`);
    assert.ok(scene.pip.y >= 0 && scene.pip.y + SPRITE_SIZE <= SCENE_HEIGHT, `${name} Pip y`);
    assert.ok(scene.pip.pose in POSES, `${name} pose`);
  }
});

test('pickQuip never repeats the previous line', () => {
  for (const random of [0, 0.25, 0.5, 0.99]) {
    const previous = CLICK_QUIPS[0];
    assert.notEqual(pickQuip(CLICK_QUIPS, previous, random), previous);
  }
  assert.equal(pickQuip(['Only'], 'Only', 0.7), 'Only');
  assert.ok(CHEER_QUIPS.includes(pickQuip(CHEER_QUIPS, null, 0.999)));
});

test('Pip cheers saves and bookings, not deletes or cancels', () => {
  assert.equal(isCheerWorthy('Booking created'), true);
  assert.equal(isCheerWorthy('Goods received'), true);
  assert.equal(isCheerWorthy('Work entry deleted'), false);
  assert.equal(isCheerWorthy('Attachment removed'), false);
  assert.equal(isCheerWorthy('Booking cancelled'), false);
});

test('Pip is on unless the stored preference says off', () => {
  assert.equal(parsePixelBuddyPreference(null), true);
  assert.equal(parsePixelBuddyPreference('on'), true);
  assert.equal(parsePixelBuddyPreference('off'), false);
});

test('every scene and sprite colour has a CSS variable', () => {
  const sceneCss = readFileSync(new URL('./PixelScene.module.css', import.meta.url), 'utf8');
  for (const name of new Set(Object.values(SCENE_PALETTE))) {
    assert.match(sceneCss, new RegExp(`--ps-${name}:`), `missing --ps-${name}`);
  }
  const spriteCss = readFileSync(new URL('./PixelBuddy.module.css', import.meta.url), 'utf8');
  for (const name of new Set(Object.values(PALETTE))) {
    assert.match(spriteCss, new RegExp(`--pb-${name}:`), `missing --pb-${name}`);
  }
});

test('raised arms never cover the face, and the two wave frames differ', () => {
  for (const [name, grid] of Object.entries(POSES)) {
    // Inside the head, around the eyes and mouth, only the head, face and goggle colours appear.
    for (const row of grid.slice(11, 18)) {
      assert.match(row.slice(8, 24), /^[12345kwemtfl]+$/, `${name} row "${row}"`);
    }
  }
  assert.notDeepEqual(POSES.waveA, POSES.waveB);
});
