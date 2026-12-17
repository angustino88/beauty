import assert from 'node:assert/strict';
import test from 'node:test';
import { PALETTE, POSES, SPRITE_SIZE, toRuns } from './sprite.ts';
import { CHEER_QUIPS, CLICK_QUIPS, isCheerWorthy, pickQuip } from './quips.ts';
import { parsePixelBuddyPreference } from './buddyPrefs.ts';

test('every pose is a full 16 × 16 grid of known palette keys', () => {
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
    for (const row of [0, 1, 2, 3, 13, 14, 15]) {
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
