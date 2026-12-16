import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import type { Group } from "three";
import type { StorageSpec } from "../models/api.ts";
import { buildCabinet, disposeCabinet } from "./buildCabinet.ts";
import type { Cabinet } from "./catalog.ts";
import { injectGlbAssetExtras } from "./storageSpec.ts";

export async function exportGroup(group: Group): Promise<File> {
  const storageSpec = group.userData.storageSpec as StorageSpec | undefined;
  if (storageSpec) {
    delete group.userData.storageSpec;
  }
  try {
    const raw = await new GLTFExporter().parseAsync(group, { binary: true });
    if (!(raw instanceof ArrayBuffer)) {
      throw new Error("Expected a binary GLB.");
    }
    const buffer = storageSpec
      ? injectGlbAssetExtras(raw, { labmango_storage: storageSpec })
      : raw;
    return new File([buffer], `${group.name}.glb`, {
      type: "model/gltf-binary",
    });
  } finally {
    disposeCabinet(group);
  }
}

export function exportCabinet(model: Cabinet): Promise<File> {
  return exportGroup(buildCabinet(model, true));
}
