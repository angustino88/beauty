import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ISLANDS } from './map/islands.ts';
import { placeLabels, type Box } from './mapLabels.ts';
import { visibleTiles, type TileData, type WorldData } from './mapTiles.ts';
import { MAX_SCALE, centerOn, fitPoints, minScale, toScreen } from './mapView.ts';
import { MAP_HEIGHT, MAP_WIDTH, project } from './projection.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`./map/${name}.json`, import.meta.url), 'utf8'));
const world: WorldData = read('world');
const SIZE = { width: 1080, height: 840 };
const FRAME: Box = { left: 0, top: 0, right: SIZE.width, bottom: SIZE.height };
const measure = (text: string) => text.length * 7;
const NAMES = ['Hoang Sa', 'Truong Sa'];
const middle = { latitude: 13, longitude: 111 };

test('Hoang Sa and Truong Sa are written whole at every zoom, clear of the pins', () => {
  const pin: Box = { left: 460, right: 620, top: 340, bottom: 460 };
  for (const scale of [minScale(SIZE), 2, 4.5, 9, 14, 20]) {
    const labels = placeLabels(centerOn(project(middle), scale, SIZE), FRAME, world, [], [pin], measure);
    for (const name of NAMES) {
      const label = labels.find(({ lines }) => lines[0] === name);
      assert.ok(label, `${name} at ${scale}`);
      const half = measure(name) / 2;
      assert.ok(label.x - half >= 0 && label.x + half <= SIZE.width, `${name} is cut off at ${scale}`);
      assert.ok(label.x + half <= pin.left || label.x - half >= pin.right || label.y <= pin.top || label.y >= pin.bottom);
    }
  }
});

test('on a phone they are written beside the pin that covers Vietnam', () => {
  const phone = { width: 390, height: 356 };
  const sites = [[48.78, 9.18], [21.03, 105.85], [10.78, 106.7]].map(([latitude, longitude]) => project({ latitude, longitude }));
  const view = fitPoints([...sites, ...ISLANDS.map((group) => project(group))], phone);
  const at = toScreen(view, project({ latitude: 14.2, longitude: 106.4 }));
  const pins: Box[] = [
    { left: at.x - 26, right: at.x + 26, top: at.y - 26, bottom: at.y + 26 },
    { left: at.x - 80, right: at.x + 80, top: at.y + 25, bottom: at.y + 48 },
    { left: 0, right: 60, top: 222, bottom: 356 },
    { left: 244, right: 390, top: 308, bottom: 356 },
  ];
  const labels = placeLabels(view, { left: 0, top: 0, right: 390, bottom: 356 }, world, [], pins, measure)
    .filter(({ kind }) => kind === 'archipelago');
  assert.deepEqual(labels.map(({ lines }) => lines[0]), NAMES);
  for (const { lines, x, y } of labels) {
    const half = measure(lines[0]) / 2;
    assert.ok(x - half > at.x && Math.abs(y - at.y) < 40, `${lines[0]} is in the sea east of Vietnam`);
    assert.ok(pins.every((pin) => x + half <= pin.left || x - half >= pin.right || y + 6 <= pin.top || y - 6 >= pin.bottom), lines[0]);
  }
});

test('they are named at the edge of the frame, and close up by any of their islands', () => {
  const edge = placeLabels(centerOn(project({ latitude: 13, longitude: 75 }), 5.2, SIZE), FRAME, world, [], [], measure);
  assert.deepEqual(edge.filter(({ kind }) => kind === 'archipelago').map(({ lines }) => lines[0]), NAMES);
  for (const { name, islands } of ISLANDS) {
    for (const island of islands) {
      const labels = placeLabels(centerOn(project(island), MAX_SCALE, SIZE), FRAME, world, [], [], measure);
      assert.ok(labels.some(({ lines }) => lines[0] === name), `${name} at ${island.name}`);
      assert.ok(labels.some(({ lines }) => lines[0] === island.name), island.name);
    }
  }
});

test('every island of both groups has its dot', () => {
  for (const { islands } of ISLANDS) {
    for (const island of islands) {
      const { x, y } = project(island);
      assert.ok(world.islets.some(([dotX, dotY]) => Math.hypot(x - dotX, y - dotY) < 0.02), island.name);
    }
  }
});

test('no name covers another', () => {
  const labels = placeLabels(centerOn(project({ latitude: 45, longitude: 15 }), 9, SIZE), FRAME, world, [], [], measure);
  assert.ok(labels.length > 30);
  const boxes = labels.map(({ lines, x, y }) => ({ half: Math.max(...lines.map(measure)) / 2, tall: lines.length * 6, x, y, lines }));
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    assert.ok(Math.abs(a.x - b.x) >= a.half + b.half || Math.abs(a.y - b.y) >= a.tall + b.tall, `${a.lines} on ${b.lines}`);
  }));
});

test('close up the tiles in view are drawn, and those of Vietnam have its roads, cities and coast', () => {
  assert.deepEqual(visibleTiles(centerOn(project(middle), 4, SIZE), SIZE), []);
  const keys = visibleTiles(centerOn(project({ latitude: 10.8, longitude: 106.7 }), 24, SIZE), SIZE);
  assert.ok(keys.length > 0 && keys.length <= 4, keys.join());
  const tiles: TileData[] = keys.map((key) => read(`tile-${key}`));
  assert.ok(tiles.some((tile) => tile.land.VNM && tile.roads && tile.coast && tile.borders));
  assert.ok(tiles.some((tile) => tile.cities?.some(([name]) => name === 'Cần Thơ')));
});

test('the world has no line across it: a border or coast never jumps from edge to edge', () => {
  for (const path of [...Object.values(world.land), world.borders!]) {
    for (const [, dx] of path.matchAll(/[l ](-?\d+)[ -]/g)) assert.ok(Math.abs(Number(dx)) < 30_000, dx);
  }
  assert.ok(MAP_HEIGHT < MAP_WIDTH);
});
