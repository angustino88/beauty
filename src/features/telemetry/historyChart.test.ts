import assert from 'node:assert/strict';
import test from 'node:test';
import { historyWindow, nearestPoint, niceStep, plotSeries } from './historyChart.ts';

const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();
const box = { from: Date.parse(at(0)), to: Date.parse(at(10)), width: 100, height: 50, bucketMs: 60_000 };

test('ranges map to resolutions and minute-aligned windows', () => {
  const window = historyWindow('7d', new Date(Date.UTC(2026, 0, 8, 12, 30, 45)));
  assert.equal(window.resolution, '1h');
  assert.equal(window.observed_at_before, '2026-01-08T12:30:00.000Z');
  assert.equal(window.observed_at_after, '2026-01-01T12:30:00.000Z');
});

test('nice steps are round numbers', () => {
  assert.equal(niceStep(10), 2.5);
  assert.equal(niceStep(0.7), 0.2);
  assert.equal(niceStep(0), 1);
});

test('a series is laid out on round bounds and broken at gaps', () => {
  const plot = plotSeries(
    { points: [0, 1, 2, 8].map((m, i) => ({ observed_at: at(m), value: String(20 + i), min: '0', max: '0' })) },
    box,
  );
  assert.equal(plot.min, 20);
  assert.equal(plot.max, 23);
  assert.equal(plot.points[0].x, 0);
  assert.equal(plot.points[0].y, 50);
  assert.equal(plot.path.match(/M/g)?.length, 2); // 2 → 8 minutes is a gap
  assert.deepEqual(plot.ticks.map((tick) => tick.value), [20, 21, 22, 23]);
});

test('a flat series still gets a band, and empty data plots nothing', () => {
  const flat = plotSeries({ points: [{ observed_at: at(1), value: '40', min: '40', max: '40' }] }, box);
  assert.ok(flat.min < 40 && flat.max > 40);
  assert.equal(plotSeries({ points: [] }, box).path, '');
});

test('the crosshair snaps to the nearest point', () => {
  const plot = plotSeries({ points: [0, 5, 10].map((m) => ({ observed_at: at(m), value: '1', min: '1', max: '1' })) }, box);
  assert.equal(nearestPoint(plot.points, 40)?.x, 50);
  assert.equal(nearestPoint([], 1), null);
});
