import { ISLANDS } from './map/islands.ts';
import { zoomLevel, type CityLabel, type TileData, type WorldData } from './mapTiles.ts';
import { toScreen, type MapView } from './mapView.ts';
import { project, type Point } from './projection.ts';

export type LabelKind = 'archipelago' | 'island' | 'country' | 'city' | 'capital' | 'ocean' | 'sea';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A name to write: `x` and `y` are the middle of its text on screen. */
export interface PlacedLabel {
  kind: LabelKind;
  lines: string[];
  x: number;
  y: number;
  /** The place itself, for kinds drawn with a dot. */
  dot: Point | null;
  /** The line that joins a name to its place when it had to be written away from it. */
  leader: { from: Point; to: Point } | null;
}

type Measure = (text: string, kind: LabelKind) => number;

export const LINE_HEIGHT: Record<LabelKind, number> = {
  archipelago: 15, island: 13, country: 16, city: 14, capital: 14, ocean: 18, sea: 14,
};
/** Zoom from which single islands are named. */
const ISLAND_ZOOM = 6;
/** Pixels between a name and its islands from which a line joins them. */
const LEADER_FROM = 14;
const ARCHIPELAGOS = ISLANDS.map(({ name, islands, ...place }) => ({
  name,
  point: project(place),
  islands: islands.map((island) => ({ name: island.name, point: project(island) })),
}));

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Long names of seas and countries break in two, as on a printed map. */
function wrap(text: string): string[] {
  const words = text.split(' ');
  if (words.length < 2 || text.length < 13) return [text];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  return cuts.reduce((best, cut) => (Math.max(...cut.map((l) => l.length)) < Math.max(...best.map((l) => l.length)) ? cut : best));
}

/**
 * The names that fit, most important first; none covers another or what is on top of the map. `frame` is the part of the
 * map that is seen; names a little outside it are placed too, for when it is dragged.
 *
 * Hoang Sa and Truong Sa come first and are always written, whole, when they are in the frame: they give way to a pin,
 * but are never left out.
 */
export function placeLabels(
  view: MapView, frame: Box, world: WorldData, tiles: TileData[], pins: Box[], measure: Measure,
): PlacedLabel[] {
  const zoom = zoomLevel(view.scale);
  const dotBox = ({ x, y }: Point): Box => ({ left: x - 2, right: x + 2, top: y - 2, bottom: y + 2 });
  const taken = [...pins, ...world.islets.map(([x, y]) => dotBox(toScreen(view, { x, y })))];
  const placed: PlacedLabel[] = [];

  const put = (kind: LabelKind, lines: string[], at: Point, spots: Point[], dot: Point | null, group?: Box) => {
    const [reachX, reachY] = [(frame.right - frame.left) / 3, (frame.bottom - frame.top) / 3];
    if (at.x < frame.left - reachX || at.y < frame.top - reachY || at.x > frame.right + reachX || at.y > frame.bottom + reachY) return;
    const width = Math.max(...lines.map((line) => measure(line, kind)));
    const height = lines.length * LINE_HEIGHT[kind];
    const options = spots.map(({ x, y }) => {
      const middle = { x: at.x + x * (width / 2 + 6), y: at.y + y * (height / 2 + 5) };
      if (group) {
        middle.x = Math.min(frame.right - width / 2 - 6, Math.max(frame.left + width / 2 + 6, middle.x));
        middle.y = Math.min(frame.bottom - height / 2 - 4, Math.max(frame.top + height / 2 + 4, middle.y));
      }
      const box = { left: middle.x - width / 2 - 3, right: middle.x + width / 2 + 3, top: middle.y - height / 2 - 1, bottom: middle.y + height / 2 + 1 };
      return { ...middle, box };
    });
    const free = options.find(({ box }) => !taken.some((other) => overlaps(box, other))) ?? (group ? options[0] : null);
    if (!free) return;
    taken.push(free.box);
    if (dot) taken.push(dotBox(dot));
    const isAway = group !== undefined && Math.hypot(
      Math.max(0, group.left - free.box.right, free.box.left - group.right),
      Math.max(0, group.top - free.box.bottom, free.box.top - group.bottom),
    ) > LEADER_FROM;
    const nearest = {
      x: Math.min(free.box.right, Math.max(free.box.left, at.x)), y: Math.min(free.box.bottom, Math.max(free.box.top, at.y)),
    };
    placed.push({ kind, lines, x: free.x, y: free.y, dot, leader: isAway ? { from: at, to: nearest } : null });
  };
  const beside = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }];

  for (const { name, point, islands } of ARCHIPELAGOS) {
    const isSeen = ({ x, y }: Point) => x > frame.left && x < frame.right && y > frame.top && y < frame.bottom;
    // Close up, the group's middle can be off screen while one of its islands is not.
    const places = islands.map((island) => toScreen(view, island.point));
    const at = [toScreen(view, point), ...places].find(isSeen);
    if (!at) continue;
    const [xs, ys] = [places.map(({ x }) => x), places.map(({ y }) => y)];
    const group = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    // Next to the middle, else just outside the group, else further out to the open sea in the east, where a name is not
    // taken for a place on land, else ever further below and above. In steps of `put`.
    const [stepX, stepY] = [measure(name, 'archipelago') / 2 + 6, LINE_HEIGHT.archipelago / 2 + 5];
    const [left, right] = [(group.left - at.x) / stepX - 1, (group.right - at.x) / stepX + 1];
    const [above, below] = [(group.top - at.y) / stepY - 1, (group.bottom - at.y) / stepY + 1];
    const close = [1, 0, -1].flatMap((x) => [{ x, y: below }, { x, y: above }]);
    const slightly = [0, 1, 2, 3, 4, 5, 6].flatMap((quarter) => [-quarter / 4, quarter / 4]);
    const east = [0.5, 1, 1.5, 2].flatMap((step) => slightly.map((y) => ({ x: right + step, y })));
    const further = [1, 2, 4, 6, 8].flatMap((step) => [1, 0, -1].flatMap((x) => [{ x, y: below + step }, { x, y: above - step }]));
    put('archipelago', [name], at, [{ x: 1.15, y: 0 }, { x: right, y: 0 }, ...close, ...east, ...further, { x: left, y: 0 }], null, group);
  }
  if (zoom >= ISLAND_ZOOM) {
    for (const { islands } of ARCHIPELAGOS) {
      for (const { name, point } of islands) put('island', [name], toScreen(view, point), beside, null);
    }
  }
  for (const [name, x, y, from, to] of world.countries) {
    if (zoom < from - 0.4 || zoom > to + 0.5) continue;
    put('country', wrap(name), toScreen(view, { x, y }), [{ x: 0, y: 0 }], null);
  }
  const city = ([name, x, y, from, capital]: CityLabel) => {
    if (zoom < from - 0.2) return;
    const at = toScreen(view, { x, y });
    put(capital ? 'capital' : 'city', [name], at, beside, at);
  };
  for (const [name, x, y, rank] of world.seas) {
    if (zoom < 2.6 + rank * 0.7 || zoom > 5.5 + rank) continue;
    put(rank ? 'sea' : 'ocean', wrap(name), toScreen(view, { x, y }), [{ x: 0, y: 0 }], null);
  }
  world.cities?.forEach(city);
  tiles.flatMap((tile) => tile.cities ?? []).sort((a, b) => a[3] - b[3]).forEach(city);
  return placed;
}
