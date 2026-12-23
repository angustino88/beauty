import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SCALE, centerOn, clampView, clusterSites, fitPoints, minScale, scaleBar, splitView, toCoordinates, toScreen, viewBetween, zoomAt,
} from './mapView.ts';
import { MAP_WIDTH, project } from './projection.ts';
import { makeSite } from './testSites.ts';

const SIZE = { width: 1000, height: 700 };
const hcmc = { id: 1, name: 'Ho Chi Minh City' };
const vietnam = { id: 1, name: 'Vietnam' };
const saigonA = makeSite({ name: 'HCM-DC1', city: hcmc, country: vietnam, coordinates: { latitude: 10.77, longitude: 106.7 }, rack_count: 20 });
const saigonB = makeSite({ name: 'HCM-DC2', city: hcmc, country: vietnam, coordinates: { latitude: 10.85, longitude: 106.77 }, rack_count: 5, level: 'critical' });
const hanoi = makeSite({ name: 'HAN-LAB', city: { id: 2, name: 'Hanoi' }, country: vietnam, coordinates: { latitude: 21.03, longitude: 105.85 } });
const stuttgart = makeSite({ name: 'STR', city: { id: 3, name: 'Stuttgart' }, country: { id: 2, name: 'Germany' }, coordinates: { latitude: 48.78, longitude: 9.18 } });

test('the projection puts places where a Mercator map has them', () => {
  assert.equal(project({ latitude: 0, longitude: 0 }).x, MAP_WIDTH / 2);
  assert.ok(project({ latitude: 48.8, longitude: 9.2 }).y < project({ latitude: 10.8, longitude: 9.2 }).y);
  assert.deepEqual(project({ latitude: 90, longitude: 0 }), project({ latitude: 84, longitude: 0 }));
});

test('pins that would overlap share one, named after what they have in common', () => {
  const world = clusterSites([saigonA, saigonB, hanoi, stuttgart], 1);
  assert.deepEqual(world.map((pin) => pin.label).sort(), ['STR', 'Vietnam · 3 buildings']);
  const group = world.find((pin) => pin.sites.length === 3)!;
  assert.equal(group.level, 'critical');
  assert.equal(group.rackCount, 25);

  const region = clusterSites([saigonA, saigonB, hanoi], 9);
  assert.deepEqual(region.map((pin) => pin.label).sort(), ['HAN-LAB', 'Ho Chi Minh City · 2 buildings']);
});

test('a building without coordinates has no pin', () => {
  assert.deepEqual(clusterSites([makeSite()], 5), []);
});

test('the first view holds every site inside the frame', () => {
  const points = [saigonA, hanoi, stuttgart].map((site) => project(site.coordinates!));
  const view = fitPoints(points, SIZE);
  for (const point of points) {
    const { x, y } = toScreen(view, point);
    assert.ok(x > 40 && x < SIZE.width - 40 && y > 40 && y < SIZE.height - 40, `${x},${y}`);
  }
  assert.equal(fitPoints([], SIZE).scale, minScale(SIZE));
  assert.ok(fitPoints([points[0]], SIZE).scale < MAX_SCALE, 'one site still shows its region');
});

test('zooming keeps the place under the pointer and the world in the frame', () => {
  const start = clampView({ scale: 3, x: -1500, y: -600 }, SIZE);
  const anchor = { x: 400, y: 300 };
  const zoomed = zoomAt(start, 2, anchor, SIZE);
  assert.ok(Math.abs((anchor.x - start.x) / start.scale - (anchor.x - zoomed.x) / zoomed.scale) < 1e-9);
  const out = zoomAt(start, 0.0001, anchor, SIZE);
  assert.equal(out.scale, minScale(SIZE));
  assert.ok(out.x >= 0 && out.y >= 0);
  assert.equal(clampView({ scale: 5, x: 900, y: 900 }, SIZE).x, 0);
});

test('a group is split by zooming only when that can separate it', () => {
  const [country] = clusterSites([saigonA, hanoi], 1);
  assert.ok(splitView(country, SIZE));
  const [city] = clusterSites([saigonA, saigonB], 1);
  assert.equal(splitView(city, SIZE), null);
});

test('a jump starts and ends where it should and keeps the target in view on the way', () => {
  const [from, to] = [centerOn(project({ latitude: 48.8, longitude: 9.2 }), 3, SIZE), centerOn(project({ latitude: 10.8, longitude: 106.7 }), 24, SIZE)];
  for (const [t, end] of [[0, from], [1, to]] as const) {
    const view = viewBetween(from, to, t, SIZE);
    for (const key of ['scale', 'x', 'y'] as const) assert.ok(Math.abs(view[key] - end[key]) < 1e-6, `${t} ${key}`);
  }
  assert.ok(viewBetween(from, { ...from, x: from.x - 100 }, 0.5, SIZE).x === from.x - 50, 'without zoom it slides evenly');
});

test('the scale bar is round and shorter towards the poles', () => {
  const equator = scaleBar(centerOn(project({ latitude: 0, longitude: 100 }), 9, SIZE), SIZE);
  assert.equal(equator.label, '200 km');
  assert.equal(equator.width, Math.round((200 / 40.075) * 9));
  const north = scaleBar(centerOn(project({ latitude: 60, longitude: 100 }), 9, SIZE), SIZE);
  assert.equal(north.label, '200 km');
  assert.ok(Math.abs(north.width - 2 * equator.width) <= 1);
});

test('a click gives the coordinate it was drawn at, as exactly as a pixel can', () => {
  const size = { width: 1000, height: 700 };
  const danang = { latitude: 16.0544, longitude: 108.2022 };
  for (const [scale, digits] of [[2, 1], [24, 2], [80, 3]]) {
    const view = centerOn(project(danang), scale, size);
    const found = toCoordinates(view, toScreen(view, project(danang)));
    assert.deepEqual(found, {
      latitude: Number(danang.latitude.toFixed(digits)),
      longitude: Number(danang.longitude.toFixed(digits)),
    });
  }
});

test('a click beside the drawn world stays on it', () => {
  const view = { scale: 1, x: 100, y: 100 };
  const { latitude, longitude } = toCoordinates(view, { x: 0, y: 0 });
  assert.ok(latitude <= 90 && longitude === -180);
});
