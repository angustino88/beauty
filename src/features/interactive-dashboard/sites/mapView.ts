import { MAP_HEIGHT, MAP_WIDTH, kilometresPerUnit, project, unproject, type Coordinates, type Point } from './projection.ts';
import { compareSites, countLabel, worstLevel } from './siteFormat.ts';
import type { Site, SiteLevel } from './types.ts';

export interface Size {
  width: number;
  height: number;
}

/** Screen pixel = map unit × scale + offset. */
export interface MapView {
  scale: number;
  x: number;
  y: number;
}

/** About half a kilometre per pixel. Closer than this the drawing is too coarse to tell where a building stands. */
export const MAX_SCALE = 80;
/** The first view stays far enough out to recognise the region. */
const FIT_SCALE = 9;
const FIT_PADDING = 110;
/** Pins closer than this would cover each other or each other's names. */
const CLUSTER_X = 104;
const CLUSTER_Y = 56;

export const minScale = (size: Size) => Math.max(0.1, Math.min(size.width / MAP_WIDTH, size.height / MAP_HEIGHT));

export const toScreen = (view: MapView, point: Point): Point => ({
  x: point.x * view.scale + view.x,
  y: point.y * view.scale + view.y,
});

/** The coordinate under a screen point, with no more decimals than one pixel can tell apart. */
export function toCoordinates(view: MapView, point: Point): Coordinates {
  const digits = Math.ceil(Math.log10((MAP_WIDTH * view.scale) / 360));
  return unproject({ x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale }, Math.max(0, digits));
}

/** Keeps the scale in range and the world in the frame: centred while it is smaller, edge to edge once larger. */
export function clampView(view: MapView, size: Size): MapView {
  const scale = Math.min(MAX_SCALE, Math.max(minScale(size), view.scale));
  const hold = (offset: number, world: number, frame: number) =>
    world <= frame ? (frame - world) / 2 : Math.min(0, Math.max(frame - world, offset));
  return {
    scale,
    x: hold(view.x, MAP_WIDTH * scale, size.width),
    y: hold(view.y, MAP_HEIGHT * scale, size.height),
  };
}

/** Zooms by `factor` and keeps the map under `anchor` (a screen point) where it is. */
export function zoomAt(view: MapView, factor: number, anchor: Point, size: Size): MapView {
  const scale = Math.min(MAX_SCALE, Math.max(minScale(size), view.scale * factor));
  const ratio = scale / view.scale;
  return clampView(
    { scale, x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio },
    size,
  );
}

export function centerOn(point: Point, scale: number, size: Size): MapView {
  return clampView({ scale, x: size.width / 2 - point.x * scale, y: size.height / 2 - point.y * scale }, size);
}

/** The view that holds every point; the whole world when there is none. */
export function fitPoints(points: Point[], size: Size, maxScale = FIT_SCALE): MapView {
  if (!points.length) return clampView({ scale: 0, x: 0, y: 0 }, size);
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const room = (frame: number) => Math.max(40, frame - 2 * FIT_PADDING);
  const scale = Math.min(
    maxScale,
    room(size.width) / Math.max(right - left, 1e-6),
    room(size.height) / Math.max(bottom - top, 1e-6),
  );
  return centerOn({ x: (left + right) / 2, y: (top + bottom) / 2 }, scale, size);
}

/** The view `t` (0 to 1) of the way from one to another. The place in the middle moves in step with the zoom. */
export function viewBetween(from: MapView, to: MapView, t: number, size: Size): MapView {
  const scale = from.scale * (to.scale / from.scale) ** t;
  const isZoom = Math.abs(to.scale / from.scale - 1) > 1e-3;
  const step = isZoom ? (1 / from.scale - 1 / scale) / (1 / from.scale - 1 / to.scale) : t;
  const middle = (view: MapView) => ({ x: (size.width / 2 - view.x) / view.scale, y: (size.height / 2 - view.y) / view.scale });
  const [a, b] = [middle(from), middle(to)];
  return {
    scale,
    x: size.width / 2 - (a.x + (b.x - a.x) * step) * scale,
    y: size.height / 2 - (a.y + (b.y - a.y) * step) * scale,
  };
}

const BAR_WIDTH = 110;

/** A round distance at most `BAR_WIDTH` pixels long, measured in the middle of the frame. */
export function scaleBar(view: MapView, size: Size): { width: number; label: string } {
  const perPixel = kilometresPerUnit((size.height / 2 - view.y) / view.scale) / view.scale;
  const longest = perPixel * BAR_WIDTH;
  const power = 10 ** Math.floor(Math.log10(longest));
  const distance = [5, 2, 1].map((digit) => digit * power).find((value) => value <= longest) ?? power;
  return { width: Math.round(distance / perPixel), label: `${distance.toLocaleString('en')} km` };
}

export interface SitePin {
  /** Stable while the same sites stay together. */
  key: string;
  sites: Site[];
  /** Map position: the site's own, or the middle of the group. */
  point: Point;
  level: SiteLevel;
  rackCount: number;
  label: string;
}

const shared = (names: (string | undefined)[]) => (names[0] && names.every((name) => name === names[0]) ? names[0] : null);

function pinOf(sites: Site[], points: Point[]): SitePin {
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const place = shared(sites.map((site) => site.city?.name)) ?? shared(sites.map((site) => site.country?.name));
  const count = countLabel(sites.length, 'building');
  return {
    key: sites.map((site) => site.id).sort((a, b) => a - b).join('-'),
    sites,
    point: { x: mean(points.map((point) => point.x)), y: mean(points.map((point) => point.y)) },
    level: worstLevel(sites.map((site) => site.level.value)),
    rackCount: sites.reduce((sum, site) => sum + site.rack_count, 0),
    label: sites.length === 1 ? sites[0].name : place ? `${place} · ${count}` : count,
  };
}

/** One pin per place on screen: sites whose pins would overlap at this scale share one. Sites off the map are left out. */
export function clusterSites(sites: Site[], scale: number): SitePin[] {
  const groups: { anchor: Point; sites: Site[]; points: Point[] }[] = [];
  for (const site of [...sites].sort(compareSites)) {
    if (!site.coordinates) continue;
    const point = project(site.coordinates);
    const near = groups.find(
      ({ anchor }) =>
        Math.abs(anchor.x - point.x) * scale < CLUSTER_X && Math.abs(anchor.y - point.y) * scale < CLUSTER_Y,
    );
    if (near) {
      near.sites.push(site);
      near.points.push(point);
    } else {
      groups.push({ anchor: point, sites: [site], points: [point] });
    }
  }
  return groups.map((group) => pinOf(group.sites, group.points));
}

/** The view that splits a group, or null when its buildings stand too close to split on this map. */
export function splitView(pin: SitePin, size: Size): MapView | null {
  const view = fitPoints(pin.sites.map((site) => project(site.coordinates!)), size, MAX_SCALE);
  return clusterSites(pin.sites, view.scale).length > 1 ? view : null;
}
