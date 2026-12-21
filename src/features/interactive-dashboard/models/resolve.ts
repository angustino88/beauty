import type { MappingVisualModelRead } from "@/shared/api/generated/api";
import type { StorageSpec } from "./api.ts";

// The backend always sends `detail_url` (empty when there is none); sources built here may omit it.
export type VisualModelSource = Omit<MappingVisualModelRead, "detail_url"> & {
  storage_spec?: StorageSpec;
  /** Close-up file of a backend reference model; empty or missing when there is none. */
  detail_url?: string;
};

/** What the renderer needs to place one library model. */
export interface VisualModel {
  /** Identifies the file content; the GLB is loaded and cached once per key. */
  cacheKey: string;
  url: string;
  /** Close-up file for inspectors and nearby stations; same shape and size as `url`. */
  detailUrl?: string;
  rotation: number;
  scale: number;
  surface: number;
  offset_x: number;
  offset_y: number;
  offset_z: number;
  storageSpec?: StorageSpec;
}

// Cache the URL only after the renderer has loaded the immutable GLB. A fresh signed
// URL remains eligible for retry if the first request failed or expired before use.
const loadedUrls = new Map<string, string>();

export function assetCacheKey(asset: Pick<VisualModelSource, "sha256">) {
  return `asset:${asset.sha256}`;
}

export function markModelLoaded(cacheKey: string, url: string) {
  if (cacheKey.startsWith("asset:") && !loadedUrls.has(cacheKey)) loadedUrls.set(cacheKey, url);
}

export function modelLoadUrl(model: VisualModel) {
  return loadedUrls.get(model.cacheKey) ?? model.url;
}

export type ModelLevel = "room" | "detail";

/** One file of a model: its cache key, the URL to load and which level it is. */
export interface ModelFile {
  cacheKey: string;
  url: string;
  level: ModelLevel;
}

/** The file to load: the close-up file when asked for and available, else the room file. */
export function pickModelFile(model: VisualModel, detail: boolean): ModelFile {
  if (detail && model.detailUrl) {
    const cacheKey = `${model.cacheKey}:detail`;
    return { cacheKey, url: loadedUrls.get(cacheKey) ?? model.detailUrl, level: "detail" };
  }
  return { cacheKey: model.cacheKey, url: modelLoadUrl(model), level: "room" };
}

/** Placement comes from the asset; the renderer fits it into each resource's box. */
export function resolveAsset(asset: VisualModelSource): VisualModel {
  const hasStorage = Boolean(asset.storage_spec?.compartments?.length);
  return {
    cacheKey: assetCacheKey(asset),
    url: asset.url,
    ...(asset.detail_url ? { detailUrl: asset.detail_url } : {}),
    rotation: asset.rotation,
    scale: 1,
    surface: asset.surface,
    offset_x: 0,
    offset_y: 0,
    offset_z: 0,
    ...(hasStorage ? { storageSpec: asset.storage_spec } : {}),
  };
}

/**
 * Room models from the layout plus those the DCIM topology's nodes show. Same id means the same asset;
 * the layout's copy wins. `undefined` stays `undefined`: an older API, where the library query fills in.
 */
export function mergeModelSources(
  roomModels: readonly VisualModelSource[] | undefined,
  nodeModels: readonly VisualModelSource[] | undefined,
): VisualModelSource[] | undefined {
  if (roomModels === undefined) return undefined;
  if (!nodeModels?.length) return roomModels as VisualModelSource[];
  const ids = new Set(roomModels.map((model) => model.id));
  return [...roomModels, ...nodeModels.filter((model) => !ids.has(model.id))];
}
