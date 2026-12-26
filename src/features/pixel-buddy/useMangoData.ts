import { useSyncExternalStore } from 'react';
import { decodeGrid, dressedRuns, gridRuns, overlayRuns, type MangoData, type PixelRun } from './mangoTypes';

/**
 * The art loads on first use, in its own chunk, so pages without the mango never download it.
 * Until it arrives the canvas keeps its size and stays empty: nothing on the page moves.
 */
let data: MangoData | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load(): void {
  if (data || loading) return;
  loading = import('./mangoData')
    .then((module) => {
      data = module.default;
      listeners.forEach((listener) => listener());
    })
    .catch(() => {
      // A failed chunk (deploy in progress, flaky network) can be retried by the next canvas.
      loading = null;
    });
}

/**
 * Fetches the art ahead of time. The offline card needs it at the one moment the network is gone,
 * so the app warms it up while still online.
 */
export function preloadMangoData(): void {
  load();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  load();
  return () => listeners.delete(listener);
}

export function useMangoData(): MangoData | null {
  return useSyncExternalStore(subscribe, () => data, () => null);
}

// Decoded runs are cached per frame, background and overlay; every canvas shares them.
const frameRuns = new Map<string, PixelRun[]>();
const backgroundRuns = new Map<string, PixelRun[]>();
const overlayCache = new Map<number, PixelRun[]>();

export function getFrameRuns(source: MangoData, frame: number, outfitName?: string | null): PixelRun[] {
  const outfit = outfitName ? source.outfits[outfitName] : undefined;
  const key = outfit ? `${frame} ${outfitName}` : String(frame);
  let runs = frameRuns.get(key);
  if (!runs) {
    runs = outfit ? dressedRuns(source, frame, outfit) : gridRuns(decodeGrid(source.frames[frame]), source.charPalette);
    frameRuns.set(key, runs);
  }
  return runs;
}

export function getBackgroundRuns(source: MangoData, name: string): PixelRun[] {
  let runs = backgroundRuns.get(name);
  if (!runs) {
    runs = gridRuns(decodeGrid(source.backgrounds[name]), source.scenePalette);
    backgroundRuns.set(name, runs);
  }
  return runs;
}

export function getOverlayRuns(source: MangoData, overlay: number): PixelRun[] {
  let runs = overlayCache.get(overlay);
  if (!runs) {
    runs = overlayRuns(source.overlays[overlay], source.scenePalette);
    overlayCache.set(overlay, runs);
  }
  return runs;
}
