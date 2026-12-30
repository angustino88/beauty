import {
  DynamicDrawUsage, Group, InstancedMesh, type BufferGeometry, type Material, type Mesh, type MeshPhysicalMaterial,
} from "three";

/**
 * Layer of a mesh that a batch draws in its place. The camera does not see this layer; the raycaster does, so the
 * mesh keeps its clicks and hover.
 */
export const PICK_ONLY_LAYER = 1;
/** A mesh with no twin draws itself: an instanced copy of one costs as much and needs its own shader. */
const MIN_INSTANCES = 2;

interface Batch {
  sources: Set<Mesh>;
  /** The mesh each instance follows, in instance order. */
  drawn: Mesh[];
  mesh: InstancedMesh | null;
  /** Sources came or went since the last sync. */
  stale: boolean;
}

/** Whether many copies of this mesh can be drawn in one call and still look the same. */
export function isBatchable(mesh: Mesh): boolean {
  const { material, geometry } = mesh;
  if (Array.isArray(material) || !material || !geometry) return false;
  if ("isSkinnedMesh" in mesh || "isInstancedMesh" in mesh || mesh.morphTargetInfluences?.length) return false;
  // Glass that writes depth must be drawn back to front, one by one.
  if (material.transparent && material.depthWrite) return false;
  return !((material as MeshPhysicalMaterial).transmission > 0);
}

function batchKey(mesh: Mesh) {
  const material = mesh.material as Material;
  return `${mesh.geometry.uuid}:${material.uuid}:${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}:${mesh.renderOrder}`;
}

/**
 * Draws meshes that share a geometry and a material in one draw call per pair, however many there are.
 *
 * The meshes stay in the scene, where React places them and the pointer finds them; only their drawing moves here.
 * Every time the scene updates its world matrices the batches copy the ones that changed, so a station that moves or
 * a device that is fitted later needs no extra call. Add this after the meshes it draws, at the scene root: the
 * scene updates its children in order. To hide a mesh, unmount it: the copies do not follow `visible`.
 */
export class InstanceBatcher extends Group {
  private readonly batches = new Map<string, Batch>();
  private readonly batchOf = new Map<Mesh, string>();

  /** Hand a mesh over. A mesh that cannot be batched is left as it is. */
  addSource(mesh: Mesh) {
    if (!isBatchable(mesh)) return;
    this.removeSource(mesh);
    const key = batchKey(mesh);
    let batch = this.batches.get(key);
    if (!batch) this.batches.set(key, (batch = { sources: new Set(), drawn: [], mesh: null, stale: true }));
    batch.sources.add(mesh);
    batch.stale = true;
    this.batchOf.set(mesh, key);
  }

  /** Take a mesh back; it draws itself again. */
  removeSource(mesh: Mesh) {
    const key = this.batchOf.get(mesh);
    const batch = key === undefined ? undefined : this.batches.get(key);
    if (!batch) return;
    batch.sources.delete(mesh);
    batch.stale = true;
    this.batchOf.delete(mesh);
    mesh.layers.set(0);
  }

  override updateMatrixWorld(force?: boolean) {
    super.updateMatrixWorld(force);
    this.sync();
  }

  private sync() {
    for (const [key, batch] of this.batches) {
      if (batch.stale) {
        this.rebuild(batch);
        if (!batch.sources.size) this.batches.delete(key);
      } else if (batch.mesh) {
        copyMovedMatrices(batch.mesh, batch.drawn);
      }
    }
  }

  private rebuild(batch: Batch) {
    batch.stale = false;
    const [first] = batch.sources;
    // A mirrored mesh has its faces the other way round, which one call cannot mix with the others.
    batch.drawn = [...batch.sources].filter((mesh) => mesh.matrixWorld.determinant() >= 0);
    if (batch.drawn.length < MIN_INSTANCES) batch.drawn = [];
    const drawn = new Set(batch.drawn);
    for (const mesh of batch.sources) mesh.layers.set(drawn.has(mesh) ? PICK_ONLY_LAYER : 0);

    if (!batch.drawn.length) {
      this.drop(batch);
      return;
    }
    if (!batch.mesh || batch.mesh.instanceMatrix.count < batch.drawn.length) {
      this.drop(batch);
      batch.mesh = this.createInstances(first, batch.drawn.length);
    }
    batch.mesh.count = batch.drawn.length;
    batch.drawn.forEach((mesh, index) => batch.mesh?.setMatrixAt(index, mesh.matrixWorld));
    markMoved(batch.mesh);
  }

  private createInstances(source: Mesh, count: number) {
    // Room to grow, so that stations arriving one by one do not each allocate a new buffer.
    const mesh = new InstancedMesh(source.geometry as BufferGeometry, source.material as Material, Math.ceil(count * 1.25));
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = source.castShadow;
    mesh.receiveShadow = source.receiveShadow;
    mesh.renderOrder = source.renderOrder;
    mesh.matrixAutoUpdate = false;
    // The pointer hits the source meshes, which belong to a station; the copies belong to none.
    mesh.raycast = () => {};
    this.add(mesh);
    return mesh;
  }

  private drop(batch: Batch) {
    if (!batch.mesh) return;
    this.remove(batch.mesh);
    // Frees the instance buffer only; the geometry and the material belong to the sources.
    batch.mesh.dispose();
    batch.mesh = null;
  }

  /** Give every mesh back and free the buffers. */
  dispose() {
    for (const mesh of [...this.batchOf.keys()]) this.removeSource(mesh);
    for (const batch of this.batches.values()) this.drop(batch);
    this.batches.clear();
  }
}

function markMoved(mesh: InstancedMesh) {
  mesh.instanceMatrix.needsUpdate = true;
  // Computed again when the camera next checks whether the batch is in view.
  mesh.boundingSphere = null;
}

function copyMovedMatrices(mesh: InstancedMesh, drawn: readonly Mesh[]) {
  const target = mesh.instanceMatrix.array;
  let moved = false;
  for (let index = 0; index < drawn.length; index++) {
    const source = drawn[index].matrixWorld.elements;
    const offset = index * 16;
    for (let element = 0; element < 16; element++) {
      const value = Math.fround(source[element]);
      if (target[offset + element] === value) continue;
      target[offset + element] = value;
      moved = true;
    }
  }
  if (moved) markMoved(mesh);
}
