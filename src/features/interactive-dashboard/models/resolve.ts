import type { MappingVisualModelRead } from "@/shared/api/generated/api";
import type { StorageSpec } from "./api.ts";

export type VisualModelSource = MappingVisualModelRead & {
  storage_spec?: StorageSpec;
};

/** What the renderer needs to place one library model. */
export interface VisualModel {
  /** Identifies the file content; the GLB is loaded and cached once per key. */
  cacheKey: string;
  url: string;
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

/** Placement comes from the asset; the renderer fits it into each resource's box. */
export function resolveAsset(asset: VisualModelSource): VisualModel {
  const hasStorage = Boolean(asset.storage_spec?.compartments?.length);
  return {
    cacheKey: assetCacheKey(asset),
    url: asset.url,
    rotation: asset.rotation,
    scale: 1,
    surface: asset.surface,
    offset_x: 0,
    offset_y: 0,
    offset_z: 0,
    ...(hasStorage ? { storageSpec: asset.storage_spec } : {}),
  };
}
