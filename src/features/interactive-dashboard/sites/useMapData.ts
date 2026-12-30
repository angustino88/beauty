import { useEffect, useSyncExternalStore } from 'react';
import { makeLayer, type Layer } from './mapDrawing';
import type { CityLabel, CountryLabel, TileData, WorldData } from './mapTiles';

const WORLD = import.meta.glob<{ default: WorldData }>('./map/world.json');
const TILES = import.meta.glob<{ default: TileData }>('./map/tile-*.json');

export interface MapData {
  world: Layer<WorldData> | null;
  tiles: ReadonlyMap<string, Layer<TileData>>;
}

/** The drawing never changes, so it is kept for the next visit of the page. */
let data: MapData = { world: null, tiles: new Map() };
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function publish(next: Partial<MapData>) {
  data = { ...data, ...next };
  listeners.forEach((listener) => listener());
}

function load(key: string, start: () => Promise<void>): Promise<void> {
  const started = loading.get(key) ?? start().catch(() => {
    loading.delete(key); // offline or a new release: the pins still work, and the next move of the map tries again
  });
  loading.set(key, started);
  return started;
}

/** Resolves when the tiles are there, or could not be loaded. */
export async function loadTiles(keys: string[]): Promise<void> {
  await Promise.all(keys.map((key) => {
    const tile = TILES[`./map/tile-${key}.json`];
    return tile && load(key, async () => {
      const layer = makeLayer((await tile()).default, 1000);
      publish({ tiles: new Map(data.tiles).set(key, layer) });
    });
  }));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** City and country names of what is loaded so far. */
export function loadedNames(): { countries: CountryLabel[]; cities: CityLabel[] } {
  const layers = [data.world, ...data.tiles.values()];
  return { countries: data.world?.data.countries ?? [], cities: layers.flatMap((layer) => layer?.data.cities ?? []) };
}

/** The world, and the detail tiles with these `{column}-{row}` keys as they arrive. Tiles of open sea do not exist. */
export function useMapData(tileKeys: string[]): MapData {
  const wanted = tileKeys.join(' ');
  useEffect(() => {
    void load('world', async () => publish({ world: makeLayer((await WORLD['./map/world.json']()).default, 100) }));
    void loadTiles(wanted.split(' '));
  }, [wanted]);
  return useSyncExternalStore(subscribe, () => data);
}
