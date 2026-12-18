import assert from 'node:assert/strict';
import test from 'node:test';
import { SCENE_MIN_SHOW_MS, holdScene, sceneHoldRemaining } from './sceneHold.ts';

test('a scene that has just started waits the whole minimum', () => {
  assert.equal(sceneHoldRemaining(1000, 1000), SCENE_MIN_SHOW_MS);
});

test('a scene waits only for what is left of the minimum', () => {
  assert.equal(sceneHoldRemaining(1000, 1500, 1200), 700);
});

test('a scene that has been up long enough does not wait', () => {
  assert.equal(sceneHoldRemaining(1000, 2200, 1200), 0);
  assert.equal(sceneHoldRemaining(1000, 9000, 1200), 0);
});

test('a clock that moved backwards never waits longer than the minimum', () => {
  assert.equal(sceneHoldRemaining(5000, 1000, 1200), 1200);
});

test('bad input does not wait', () => {
  assert.equal(sceneHoldRemaining(Number.NaN, 1000), 0);
  assert.equal(sceneHoldRemaining(1000, 1000, 0), 0);
});

test('holdScene resolves at once for a scene that has been up long enough', async () => {
  const started = Date.now() - SCENE_MIN_SHOW_MS - 50;
  const before = Date.now();
  await holdScene(started);
  assert.ok(Date.now() - before < 50);
});

test('holdScene waits out the rest of the minimum', async () => {
  const before = Date.now();
  await holdScene(before, 60);
  assert.ok(Date.now() - before >= 55);
});
