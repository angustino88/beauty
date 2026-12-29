import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene } from "three";
import { shadowCastersMark } from "./shadowCasters.ts";

function room() {
  const scene = new Scene();
  const station = new Group();
  const rack = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  rack.castShadow = true;
  const fan = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  station.add(rack, fan);
  scene.add(station);
  const mark = () => {
    scene.updateMatrixWorld();
    return shadowCastersMark(scene);
  };
  return { scene, station, rack, fan, mark };
}

test("a still room keeps its mark, also while a part without a shadow turns", () => {
  const { fan, mark } = room();
  const before = mark();
  fan.rotation.y = 1;
  fan.position.x = 3;
  assert.equal(mark(), before);
});

test("moving, turning, resizing, hiding or adding a caster changes the mark", () => {
  const { scene, station, rack, mark } = room();
  const seen = new Set([mark()]);
  const changes = [
    () => { station.position.x = 2; },
    () => { station.rotation.y = Math.PI / 4; },
    () => { rack.scale.y = 2; },
    () => { rack.geometry = new BoxGeometry(2, 1, 1); },
    () => { rack.visible = false; },
    () => { scene.add(rack.clone()); scene.children.at(-1)!.visible = true; },
  ];
  changes.forEach((change, index) => {
    change();
    seen.add(mark());
    assert.equal(seen.size, index + 2, `change ${index} gave no new mark`);
  });
});
