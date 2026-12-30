import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Raycaster, Scene, Vector3 } from "three";
import { InstanceBatcher, isBatchable, PICK_ONLY_LAYER } from "./instanceBatcher.ts";

const geometry = new BoxGeometry(1, 1, 1);
const steel = new MeshStandardMaterial();

function sceneWith(...meshes: Mesh[]) {
  const scene = new Scene();
  const stations = new Group();
  stations.add(...meshes);
  const batcher = new InstanceBatcher();
  scene.add(stations, batcher);
  return { scene, stations, batcher };
}

function boxAt(x: number, material = steel) {
  const mesh = new Mesh(geometry, material);
  mesh.position.x = x;
  return mesh;
}

const batchesOf = (batcher: InstanceBatcher) => batcher.children as InstancedMesh[];

function instanceX(mesh: InstancedMesh, index: number) {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new Vector3().setFromMatrixPosition(matrix).x;
}

test("meshes with one geometry and material are drawn by one batch, and stay pickable themselves", () => {
  const meshes = [boxAt(0), boxAt(5), boxAt(10)];
  const { scene, stations, batcher } = sceneWith(...meshes);
  meshes.forEach((mesh) => batcher.addSource(mesh));
  scene.updateMatrixWorld();

  const [batch] = batchesOf(batcher);
  assert.equal(batchesOf(batcher).length, 1);
  assert.equal(batch.count, 3);
  assert.deepEqual([0, 1, 2].map((index) => instanceX(batch, index)), [0, 5, 10]);
  assert.ok(meshes.every((mesh) => !mesh.layers.isEnabled(0) && mesh.layers.isEnabled(PICK_ONLY_LAYER)));

  const raycaster = new Raycaster(new Vector3(5, 0, 10), new Vector3(0, 0, -1));
  raycaster.layers.enable(PICK_ONLY_LAYER);
  assert.equal(raycaster.intersectObject(stations, true)[0]?.object, meshes[1]);
  // The copies answer to no station, so they are never hit.
  assert.equal(raycaster.intersectObject(batcher, true).length, 0);
});

test("a parent that moves takes its instances along without being registered again", () => {
  const meshes = [boxAt(0), boxAt(5)];
  const { scene, stations, batcher } = sceneWith(...meshes);
  meshes.forEach((mesh) => batcher.addSource(mesh));
  scene.updateMatrixWorld();
  const version = batchesOf(batcher)[0].instanceMatrix.version;

  scene.updateMatrixWorld();
  assert.equal(batchesOf(batcher)[0].instanceMatrix.version, version, "nothing moved, so nothing is uploaded");

  stations.position.x = 100;
  scene.updateMatrixWorld();
  assert.equal(instanceX(batchesOf(batcher)[0], 1), 105);
  assert.ok(batchesOf(batcher)[0].instanceMatrix.version > version);
});

test("a mesh with no twin draws itself, and joins a batch when one arrives", () => {
  const meshes = [boxAt(0), boxAt(5)];
  const { scene, batcher } = sceneWith(...meshes);
  batcher.addSource(meshes[0]);
  scene.updateMatrixWorld();
  assert.equal(batchesOf(batcher).length, 0);
  assert.ok(meshes[0].layers.isEnabled(0));

  batcher.addSource(meshes[1]);
  scene.updateMatrixWorld();
  assert.equal(batchesOf(batcher)[0].count, 2);
  assert.ok(!meshes[0].layers.isEnabled(0));
});

test("a removed mesh leaves its batch and draws itself again", () => {
  const meshes = [boxAt(0), boxAt(5), boxAt(10)];
  const { scene, batcher } = sceneWith(...meshes);
  meshes.forEach((mesh) => batcher.addSource(mesh));
  scene.updateMatrixWorld();

  batcher.removeSource(meshes[0]);
  scene.updateMatrixWorld();
  assert.ok(meshes[0].layers.isEnabled(0));
  assert.equal(batchesOf(batcher)[0].count, 2);
  assert.equal(instanceX(batchesOf(batcher)[0], 0), 5);

  batcher.dispose();
  assert.equal(batchesOf(batcher).length, 0);
  assert.ok(meshes.every((mesh) => mesh.layers.isEnabled(0)));
});

test("materials and shadow settings are never mixed in a batch", () => {
  const copper = new MeshStandardMaterial();
  const shadowed = [boxAt(4), boxAt(5)];
  shadowed.forEach((mesh) => { mesh.castShadow = true; });
  const meshes = [boxAt(0), boxAt(1), boxAt(2, copper), boxAt(3, copper), ...shadowed];
  const { scene, batcher } = sceneWith(...meshes);
  meshes.forEach((mesh) => batcher.addSource(mesh));
  scene.updateMatrixWorld();
  assert.deepEqual(batchesOf(batcher).map((batch) => [batch.material === copper, batch.castShadow, batch.count]), [
    [false, false, 2], [true, false, 2], [false, true, 2],
  ]);
});

test("a mirrored mesh draws itself: its faces wind the other way", () => {
  const meshes = [boxAt(0), boxAt(5), boxAt(10)];
  meshes[2].scale.x = -1;
  const { scene, batcher } = sceneWith(...meshes);
  meshes.forEach((mesh) => batcher.addSource(mesh));
  scene.updateMatrixWorld();
  assert.equal(batchesOf(batcher)[0].count, 2);
  assert.ok(meshes[2].layers.isEnabled(0));
});

test("a batch grows with the stations that arrive after it", () => {
  const meshes = Array.from({ length: 50 }, (_, index) => boxAt(index));
  const { scene, batcher } = sceneWith(...meshes);
  for (const mesh of meshes) {
    batcher.addSource(mesh);
    scene.updateMatrixWorld();
  }
  assert.equal(batchesOf(batcher).length, 1);
  assert.equal(batchesOf(batcher)[0].count, 50);
  assert.equal(instanceX(batchesOf(batcher)[0], 49), 49);
});

test("glass that must be sorted, and meshes with several materials, are left alone", () => {
  assert.equal(isBatchable(boxAt(0)), true);
  assert.equal(isBatchable(boxAt(0, new MeshStandardMaterial({ transparent: true }))), false);
  assert.equal(isBatchable(boxAt(0, new MeshStandardMaterial({ transparent: true, depthWrite: false }))), true);
  assert.equal(isBatchable(new Mesh(geometry, [steel, steel])), false);
});
