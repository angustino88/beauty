import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera } from "three";
import { LABEL_ALWAYS, LABEL_PRIORITY } from "./labelLayout.ts";
import { LabelRegistry, type SceneLabel } from "./labelRegistry.ts";

const viewport = { width: 1000, height: 800 };
const label = (x: number, extra: Partial<SceneLabel> = {}): SceneLabel => ({
  anchor: [x, 0, 0], width: 100, height: 30, priority: LABEL_PRIORITY.plain, ...extra,
});

function camera() {
  const result = new PerspectiveCamera(50, viewport.width / viewport.height, 0.1, 500);
  result.position.set(0, 0, 10);
  result.updateMatrixWorld();
  return result;
}

test("labels that would cover each other on the screen are thinned out", () => {
  const registry = new LabelRegistry(() => {});
  registry.set("a", label(0));
  registry.set("b", label(0.2, { priority: LABEL_PRIORITY.warning }));
  registry.set("c", label(4));
  registry.layout(camera(), viewport);
  assert.deepEqual(["a", "b", "c"].map(registry.isShown), [false, true, true]);
});

test("a label behind the camera or outside the view is not shown", () => {
  const registry = new LabelRegistry(() => {});
  registry.set("behind", label(0, { anchor: [0, 0, 20], priority: LABEL_ALWAYS }));
  registry.set("outside", label(100, { priority: LABEL_ALWAYS }));
  registry.layout(camera(), viewport);
  assert.deepEqual(["behind", "outside"].map(registry.isShown), [false, false]);
});

test("a change asks for a frame; a layout that changes nothing tells nobody", () => {
  let frames = 0;
  let calls = 0;
  const registry = new LabelRegistry(() => { frames += 1; });
  registry.subscribe(() => { calls += 1; });
  registry.set("a", label(0));
  assert.deepEqual([registry.changed, frames], [true, 1]);
  registry.layout(camera(), viewport);
  registry.layout(camera(), viewport);
  assert.deepEqual([registry.changed, calls], [false, 1]);
  registry.delete("a");
  registry.layout(camera(), viewport);
  assert.deepEqual([registry.isShown("a"), calls], [false, 2]);
});
