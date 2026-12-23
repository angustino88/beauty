import { useEffect, useSyncExternalStore } from 'react';
import { makeLayer, type Layer } from './mapDrawing';
import type { TileData, WorldData } from './mapTiles';

const WORLD = import.meta.glob<{ default: WorldData }>('./map/world.json');
const TILES = import.meta.glob<{ default: TileData }>('./map/tile-*.json');

export interface MapData {
  world: Layer<WorldData> | null;
  tiles: ReadonlyMap<string, Layer<TileData>>;
}

/** The drawing never changes, so it is kept for the next visit of the page. */
let data: MapData = { world: null, tiles: new Map() };
const loading = new Set<string>();
const listeners = new Set<() => void>();

function publish(next: Partial<MapData>) {
  data = { ...data, ...next };
  listeners.forEach((listener) => listener());
}

async function load(key: string, start: () => Promise<void>) {
  if (loading.has(key)) return;
  loading.add(key);
  try {
    await start();
  } catch {
    loading.delete(key); // offline or a new release: the pins still work, and the next move of the map tries again
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The world, and the detail tiles with these `{column}-{row}` keys as they arrive. Tiles of open sea do not exist. */
export function useMapData(tileKeys: string[]): MapData {
  const wanted = tileKeys.join(' ');
  useEffect(() => {
    void load('world', async () => publish({ world: makeLayer((await WORLD['./map/world.json']()).default, 100) }));
    for (const key of wanted.split(' ')) {
      const tile = TILES[`./map/tile-${key}.json`];
      if (tile) {
        void load(key, async () => {
          const layer = makeLayer((await tile()).default, 1000);
          publish({ tiles: new Map(data.tiles).set(key, layer) });
        });
      }
    }
  }, [wanted]);
  return useSyncExternalStore(subscribe, () => data);
}
