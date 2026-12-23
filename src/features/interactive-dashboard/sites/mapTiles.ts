import { MAP_HEIGHT, MAP_WIDTH } from './projection.ts';
import type { MapView, Size } from './mapView.ts';

/** Side of a detail tile in map units. */
export const TILE_SIZE = 100;
/** From this scale on the far view is too coarse and the detail tiles are drawn. */
export const DETAIL_SCALE = 10;

/** Zoom level as web maps count it, the measure Natural Earth gives its names. */
export const zoomLevel = (scale: number) => Math.log2((scale * MAP_WIDTH) / 256);
/** Places named only closer than this are kept in the tiles. */
export const DETAIL_ZOOM = Math.floor(10 * zoomLevel(DETAIL_SCALE)) / 10;

/** Name, x, y, first zoom, last zoom. */
export type CountryLabel = [string, number, number, number, number];
/** Name, x, y, rank: 0 for oceans. */
export type SeaLabel = [string, number, number, number];
/** Name, x, y, first zoom, 1 for a capital. Biggest first. */
export type CityLabel = [string, number, number, number, number];

interface MapLayers {
  /** Path by country code. */
  land: Record<string, string>;
  borders?: string;
  lakes?: string;
  rivers?: string;
  /** The sea floor deeper than so many metres. */
  depth200?: string;
  depth2000?: string;
  depth4000?: string;
  cities?: CityLabel[];
}

/** Paths in hundredths of a map unit. */
export interface WorldData extends MapLayers {
  countries: CountryLabel[];
  seas: SeaLabel[];
  /** The islets of Hoàng Sa and Trường Sa. */
  islets: [number, number][];
}

/** Paths in thousandths of a map unit. */
export interface TileData extends MapLayers {
  coast?: string;
  roads?: string;
  urban?: string;
  reefs?: string;
}

/** The `{column}-{row}` keys of the tiles a view shows. */
export function visibleTiles(view: MapView, size: Size): string[] {
  if (view.scale < DETAIL_SCALE) return [];
  const range = (offset: number, frame: number, world: number) => {
    const first = Math.max(0, Math.floor(-offset / view.scale / TILE_SIZE));
    const last = Math.min(Math.ceil(world / TILE_SIZE) - 1, Math.floor((frame - offset) / view.scale / TILE_SIZE));
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
  };
  const rows = range(view.y, size.height, MAP_HEIGHT);
  return range(view.x, size.width, MAP_WIDTH).flatMap((column) => rows.map((row) => `${column}-${row}`));
}
