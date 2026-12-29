import { createContext, useContext, useLayoutEffect, type RefObject } from "react";
import type { Material, Mesh, Object3D } from "three";
import type { InstanceBatcher } from "../utils/instanceBatcher";

/** The room's batcher; null in the inspectors, whose few parts draw themselves. */
export const BatcherContext = createContext<InstanceBatcher | null>(null);

/** Draw this mesh together with its twins in the room. Its material may change; its geometry may not. */
export function useBatchedMesh(ref: RefObject<Mesh | null>, material: Material, enabled = true) {
  const batcher = useContext(BatcherContext);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!batcher || !mesh || !enabled) return;
    batcher.addSource(mesh);
    return () => batcher.removeSource(mesh);
  }, [batcher, ref, material, enabled]);
}

/** Draw every mesh of a loaded model together with the same meshes of its other copies in the room. */
export function useBatchedModel(object: Object3D) {
  const batcher = useContext(BatcherContext);
  useLayoutEffect(() => {
    if (!batcher) return;
    const meshes: Mesh[] = [];
    object.traverse((node) => {
      if ((node as Mesh).isMesh) meshes.push(node as Mesh);
    });
    meshes.forEach((mesh) => batcher.addSource(mesh));
    return () => meshes.forEach((mesh) => batcher.removeSource(mesh));
  }, [batcher, object]);
}
