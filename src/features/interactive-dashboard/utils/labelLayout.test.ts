import assert from "node:assert/strict";
import { test } from "node:test";
import { LABEL_ALWAYS, LABEL_PRIORITY, labelSize, placeLabels, type LabelBox } from "./labelLayout.ts";

const box = (id: string, x: number, y: number, extra: Partial<LabelBox> = {}): LabelBox => ({
  id, x, y, width: 100, height: 30, priority: LABEL_PRIORITY.plain, distance: 10, ...extra,
});
const ids = (set: Set<string>) => [...set].sort();
const none = new Set<string>();

test("labels with room for both are all shown", () => {
  assert.deepEqual(ids(placeLabels([box("a", 0, 0), box("b", 200, 0), box("c", 0, 50)], none)), ["a", "b", "c"]);
});

test("of two labels that cover each other the nearer one stays", () => {
  assert.deepEqual(ids(placeLabels([box("far", 0, 0, { distance: 30 }), box("near", 40, 5)], none)), ["near"]);
});

test("a critical label wins over a nearer plain one", () => {
  const critical = box("critical", 0, 0, { priority: LABEL_PRIORITY.critical, distance: 90 });
  assert.deepEqual(ids(placeLabels([box("near", 40, 5, { distance: 1 }), critical], none)), ["critical"]);
});

test("a label that is shown keeps its place until something more important needs it", () => {
  const near = box("near", 40, 5, { distance: 1 });
  const shown = box("shown", 0, 0, { distance: 90 });
  assert.deepEqual(ids(placeLabels([near, shown], new Set(["shown"]))), ["shown"]);
  const warning = { ...near, priority: LABEL_PRIORITY.warning };
  assert.deepEqual(ids(placeLabels([warning, shown], new Set(["shown"]))), ["near"]);
});

test("labels the user asked for are shown even on top of each other, and clear the space around them", () => {
  const pinned = [box("p1", 0, 0, { priority: LABEL_ALWAYS }), box("p2", 10, 0, { priority: LABEL_ALWAYS })];
  assert.deepEqual(ids(placeLabels([box("plain", 20, 0, { distance: 1 }), ...pinned], none)), ["p1", "p2"]);
});

test("a crowded hall keeps a readable set: no two shown labels touch", () => {
  const boxes = Array.from({ length: 400 }, (_, index) =>
    box(`s${index}`, (index % 20) * 40, Math.floor(index / 20) * 12, { distance: index }));
  const shown = placeLabels(boxes, none);
  const placed = boxes.filter((item) => shown.has(item.id));
  assert.ok(placed.length > 20 && placed.length < 120, `${placed.length} shown`);
  for (const a of placed) {
    for (const b of placed) {
      if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 100 || Math.abs(a.y - b.y) >= 30);
    }
  }
});

test("a longer name needs a wider label, up to the widest one the style allows", () => {
  assert.ok(labelSize(["Rack A01"]).width < labelSize(["Rack A01 north"]).width);
  assert.equal(labelSize(["x".repeat(200)], { maxWidth: 190 }).width, 190);
  assert.ok(labelSize(["a", "b"]).height > labelSize(["a"]).height);
});
