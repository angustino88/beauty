import { LINE_HEIGHT, placeLabels, type Box, type LabelKind } from './mapLabels.ts';
import { TILE_SIZE, visibleTiles, zoomLevel, type TileData, type WorldData } from './mapTiles.ts';
import { toScreen, type MapView, type Size } from './mapView.ts';
import { MAP_HEIGHT, MAP_WIDTH, project, type Point } from './projection.ts';

const COLORS = {
  outside: '#0b1626',
  shelf: '#133049',
  depth200: '#102940',
  depth2000: '#0e2337',
  depth4000: '#0c1d2f',
  graticule: 'rgb(148 180 220 / 9%)',
  shore: 'rgb(98 160 214 / 16%)',
  coast: '#5d86ad',
  land: '#26384d',
  siteLand: '#30506a',
  lake: '#133049',
  river: 'rgb(78 134 182 / 55%)',
  urban: 'rgb(214 200 170 / 12%)',
  road: 'rgb(214 200 170 / 20%)',
  border: 'rgb(190 206 224 / 42%)',
  borderEdge: 'rgb(10 18 32 / 45%)',
  reef: 'rgb(110 200 200 / 35%)',
  islet: '#8fd0e8',
  leader: 'rgb(143 208 232 / 55%)',
  halo: 'rgb(10 20 34 / 88%)',
};
const LABELS: Record<LabelKind, { color: string; font: string; spacing: string }> = {
  archipelago: { color: '#d7f1fb', font: '600 12px', spacing: '0px' },
  island: { color: '#a9d9ea', font: '400 11px', spacing: '0px' },
  country: { color: '#dbe5f0', font: '600 13px', spacing: '0.6px' },
  capital: { color: '#dbe5f0', font: '500 12px', spacing: '0px' },
  city: { color: '#a9bacd', font: '400 11.5px', spacing: '0px' },
  ocean: { color: '#6f9cc4', font: 'italic 400 15px', spacing: '2px' },
  sea: { color: '#6694bd', font: 'italic 400 12px', spacing: '1px' },
};

type Paths<T> = { [K in keyof T as T[K] extends string | undefined ? K : never]: Path2D | undefined };
interface Shapes extends Paths<TileData> {
  land: Map<string, Path2D>;
  allLand: Path2D;
}
export interface Layer<T> {
  data: T;
  shapes: Shapes;
  /** Path units per map unit. */
  precision: number;
}

export function makeLayer<T extends WorldData | TileData>(data: T, precision: number): Layer<T> {
  const { land, ...others } = data;
  const byCountry = new Map(Object.entries(land ?? {}).map(([code, path]) => [code, new Path2D(path)]));
  const allLand = new Path2D(Object.values(land ?? {}).join(''));
  const paths = Object.fromEntries(
    Object.entries(others).filter(([, path]) => typeof path === 'string').map(([name, path]) => [name, new Path2D(path as string)]),
  );
  return { data, shapes: { ...(paths as Paths<TileData>), land: byCountry, allLand }, precision };
}

const GRATICULE = [
  ...Array.from({ length: 23 }, (_, i) => `M${((i + 1) * MAP_WIDTH) / 24} 0V${MAP_HEIGHT}`),
  ...[-45, -30, -15, 0, 15, 30, 45, 60, 75].map((latitude) => `M0 ${project({ latitude, longitude: 0 }).y}H${MAP_WIDTH}`),
].join('');

/** The countries these places are in, found on the drawn land because a site has a country name but no code. */
export function countriesAt(context: CanvasRenderingContext2D, world: Layer<WorldData>, points: Point[]): Set<string> {
  context.setTransform(1, 0, 0, 1, 0, 0);
  const inside = ({ x, y }: Point) =>
    [...world.shapes.land].find(([, path]) => context.isPointInPath(path, x * world.precision, y * world.precision))?.[0];
  return new Set(points.map(inside).filter((code) => code !== undefined));
}

export interface Scene {
  view: MapView;
  size: Size;
  /** The part that is seen; the rest is margin. */
  frame: Box;
  world: Layer<WorldData>;
  tiles: ReadonlyMap<string, Layer<TileData>>;
  siteCountries: ReadonlySet<string>;
  /** What the pins cover; names keep clear of it. */
  pins: Box[];
  fontFamily: string;
}

function drawLayer(
  context: CanvasRenderingContext2D, { shapes, precision }: Layer<WorldData | TileData>, scale: number, countries: ReadonlySet<string>,
) {
  const zoom = scale / precision;
  const px = 1 / zoom; // one screen pixel in path units
  const zoomedIn = zoomLevel(scale);
  const fill = (path: Path2D | undefined, color: string) => {
    if (!path) return;
    context.fillStyle = color;
    context.fill(path);
  };
  const stroke = (path: Path2D | undefined, color: string, width: number) => {
    if (!path) return;
    context.strokeStyle = color;
    context.lineWidth = width * px;
    context.stroke(path);
  };
  context.scale(1 / precision, 1 / precision);
  context.lineJoin = 'bevel'; // round joins on a coast of 60,000 points double the painting time
  fill(shapes.depth200, COLORS.depth200);
  fill(shapes.depth2000, COLORS.depth2000);
  fill(shapes.depth4000, COLORS.depth4000);
  // Only tiles have their coast apart: elsewhere the edge of the land is the coast.
  const coast = shapes.coast ?? (precision === 100 ? shapes.allLand : undefined);
  stroke(coast, COLORS.shore, 9);
  stroke(coast, COLORS.shore, 4.5);
  fill(shapes.reefs, COLORS.reef);
  fill(shapes.allLand, COLORS.land);
  for (const code of countries) fill(shapes.land.get(code), COLORS.siteLand);
  fill(shapes.urban, COLORS.urban);
  stroke(shapes.rivers, COLORS.river, zoomedIn < 4 ? 0.6 : 1);
  fill(shapes.lakes, COLORS.lake);
  stroke(shapes.roads, COLORS.road, Math.min(1.6, 0.5 + (zoomedIn - 5) * 0.35));
  stroke(coast, COLORS.coast, zoomedIn < 4 ? 0.7 : 1);
  stroke(shapes.borders, COLORS.borderEdge, zoomedIn < 4 ? 1.6 : 3);
  stroke(shapes.borders, COLORS.border, zoomedIn < 4 ? 0.7 : 1.1);
}

export function drawMap(context: CanvasRenderingContext2D, scene: Scene, ratio: number) {
  const { view, size, world, tiles, siteCountries } = scene;
  const place = () => context.setTransform(view.scale * ratio, 0, 0, view.scale * ratio, view.x * ratio, view.y * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = COLORS.outside;
  context.fillRect(0, 0, size.width, size.height);
  context.fillStyle = COLORS.shelf;
  context.fillRect(view.x, view.y, MAP_WIDTH * view.scale, MAP_HEIGHT * view.scale);

  const wanted = visibleTiles(view, size);
  const loaded = wanted.filter((key) => tiles.has(key));
  if (!wanted.length || loaded.length < wanted.length) {
    context.save();
    place();
    drawLayer(context, world, view.scale, siteCountries);
    context.restore();
  }
  for (const key of loaded) {
    const [column, row] = key.split('-').map(Number);
    const edge = (index: number, offset: number) => Math.round((index * TILE_SIZE * view.scale + offset) * ratio);
    const [left, top, right, bottom] = [edge(column, view.x), edge(row, view.y), edge(column + 1, view.x), edge(row + 1, view.y)];
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.beginPath();
    context.rect(left, top, right - left, bottom - top);
    context.clip();
    context.fillStyle = COLORS.shelf;
    context.fillRect(left, top, right - left, bottom - top);
    place();
    drawLayer(context, tiles.get(key)!, view.scale, siteCountries);
    context.restore();
  }

  context.save();
  place();
  context.strokeStyle = COLORS.graticule;
  context.lineWidth = 1 / view.scale;
  context.stroke(new Path2D(GRATICULE));
  context.restore();

  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = COLORS.islet;
  const radius = Math.min(2.6, 0.9 + zoomLevel(view.scale) * 0.2);
  for (const [x, y] of world.data.islets) {
    const at = toScreen(view, { x, y });
    context.beginPath();
    context.arc(at.x, at.y, radius, 0, 2 * Math.PI);
    context.fill();
  }
  drawLabels(context, scene, loaded.map((key) => tiles.get(key)!.data));
}

const widths = new Map<string, number>();

function drawLabels(context: CanvasRenderingContext2D, { view, frame, world, pins, fontFamily }: Scene, tiles: TileData[]) {
  const setStyle = (kind: LabelKind) => {
    context.font = `${LABELS[kind].font} ${fontFamily}`;
    if ('letterSpacing' in context) context.letterSpacing = LABELS[kind].spacing;
  };
  const measure = (text: string, kind: LabelKind) => {
    const key = `${kind}|${fontFamily}|${text}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    setStyle(kind);
    const { width } = context.measureText(text);
    widths.set(key, width);
    return width;
  };
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  for (const { kind, lines, x, y, dot, leader } of placeLabels(view, frame, world.data, tiles, pins, measure)) {
    if (leader) {
      context.beginPath();
      context.moveTo(leader.from.x, leader.from.y);
      context.lineTo(leader.to.x, leader.to.y);
      context.strokeStyle = COLORS.leader;
      context.lineWidth = 1;
      context.stroke();
    }
    if (dot) {
      context.beginPath();
      context.arc(dot.x, dot.y, kind === 'capital' ? 2.6 : 1.9, 0, 2 * Math.PI);
      context.fillStyle = LABELS[kind].color;
      context.strokeStyle = COLORS.halo;
      context.lineWidth = 2;
      context.stroke();
      context.fill();
    }
    setStyle(kind);
    lines.forEach((line, i) => {
      const lineY = y + (i - (lines.length - 1) / 2) * LINE_HEIGHT[kind];
      if (kind !== 'ocean' && kind !== 'sea') {
        context.strokeStyle = COLORS.halo;
        context.lineWidth = 3;
        context.strokeText(line, x, lineY);
      }
      context.fillStyle = LABELS[kind].color;
      context.fillText(line, x, lineY);
    });
  }
  if ('letterSpacing' in context) context.letterSpacing = '0px';
}

/** Forgets measured names, once the web font has replaced the fallback. */
export const forgetLabelWidths = () => widths.clear();
