import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { classifyModelGroup } from "../../spaces/visual-models/modelGroup.ts";
import { cabinets, findModel, unitCount } from "./catalog.ts";
import { RACK_CHASSIS_WIDTH_MM } from "./dimensions.ts";
import {
  isComputer,
  labDevices,
  labFamilies,
  matchesDevice,
} from "./embedded.ts";
import {
  atUnit,
  canMount,
  devices,
  rackDevices,
  readRackDraft,
  starterLayout,
  supportsRack,
  validLayout,
} from "./rack.ts";

function requireModel(id: string) {
  const model = findModel(id);
  assert.ok(model, `Expected cabinet preset "${id}"`);
  return model;
}

const compute = requireModel("compute");
const edge = requireModel("edge");
const liquid = requireModel("liquid");

test("ten distinct rack devices have thumbnails and fit together in a compute rack", () => {
  assert.equal(new Set(rackDevices.map((d) => d.id)).size, 10);
  let unit = 1;
  const mounts = rackDevices.map((d) => {
    assert.ok(
      existsSync(new URL("./equipment/" + d.id + ".webp", import.meta.url)),
    );
    const start = unit;
    unit += d.units;
    return { id: d.id, unit: start };
  });
  assert.ok(validLayout(compute, mounts));
  assert.deepEqual(
    readRackDraft({ rackLayout: { frame: "compute", mounts } }),
    {
      rack: compute,
      layout: mounts,
    },
  );
});

test("all compatible starter racks have valid visual templates and free space", () => {
  const racks = cabinets.filter(supportsRack);
  assert.equal(racks.length, 10);
  for (const rack of racks) {
    const layout = starterLayout(rack);
    assert.ok(layout.length && validLayout(rack, layout), rack.name);
    assert.ok(
      Array.from({ length: unitCount(rack) }, (_, i) => i + 1).some(
        (u) => !atUnit(layout, u),
      ),
    );
  }
});

test("rack units are one-based and multi-unit devices reserve their full span", () => {
  const layout = [{ unit: 3, id: "gpu" }];
  assert.equal(atUnit(layout, 6), layout[0]);
  assert.equal(atUnit(layout, 7), undefined);
  for (const unit of [-2, 0, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2, 3, 5, 6, 42, 43]) {
    assert.ok(!canMount(compute, layout, { unit, id: "server" }));
  }
  for (const unit of [1, 7, 41]) {
    assert.ok(canMount(compute, layout, { unit, id: "server" }));
  }
  assert.ok(canMount(compute, layout, { unit: 42, id: "switch" }));
  // Exact top-U boundary for multi-U devices: 4U GPU fits at U39..42, fails at U40.
  assert.ok(canMount(compute, [], { unit: 39, id: "gpu" }));
  assert.ok(!canMount(compute, [], { unit: 40, id: "gpu" }));
  // Containment overlap: a 4U device at U2..5 overlaps a 1U switch at U4.
  assert.ok(!canMount(compute, [{ unit: 4, id: "switch" }], { unit: 2, id: "gpu" }));
  // Depth boundary: edge rack is 1000 mm deep (usable 820 mm).
  // Disk enclosure (820 mm) fits exactly; GPU accelerator (920 mm) exceeds depth.
  assert.ok(canMount(edge, [], { unit: 1, id: "disk" }));
  assert.ok(!canMount(edge, [], { unit: 1, id: "gpu" }));
  assert.ok(!canMount(liquid, [], { unit: 1, id: "switch" }));
});

test("malformed, unsupported and overlapping rack template metadata is ignored", () => {
  for (const mounts of [
    null,
    undefined,
    "[]",
    42,
    {},
    [null],
    [123],
    [{ unit: 1 }],
    [{ id: "server" }],
    [{ unit: "1", id: "server" }],
    [{ unit: 1, id: 99 }],
    [{ unit: 0, id: "switch" }],
    [{ unit: 1.5, id: "switch" }],
    [{ unit: 1, id: "missing" }],
    [{ unit: 41, id: "gpu" }],
    [
      { unit: 4, id: "server" },
      { unit: 3, id: "disk" },
    ],
    [
      { unit: 10, id: "switch" },
      { unit: 10, id: "switch" },
    ],
    Array.from({ length: 43 }, (_, i) => ({ unit: i + 1, id: "switch" })),
  ]) {
    assert.equal(readRackDraft({ rackLayout: { frame: "compute", mounts } }), undefined);
    assert.equal(validLayout(compute, mounts), false);
  }
  for (const extras of [
    undefined,
    null,
    false,
    "rackLayout",
    42,
    [],
    {},
    { rackLayout: null },
    { rackLayout: "invalid" },
    { rackLayout: { frame: 123, mounts: [] } },
    { rackLayout: { frame: "unknown", mounts: [] } },
    { rackLayout: { frame: "liquid", mounts: [] } },
    { rackLayout: { frame: "edge", mounts: [{ unit: 1, id: "gpu" }] } },
  ]) {
    assert.equal(readRackDraft(extras), undefined);
  }
  assert.ok(validLayout(compute, []));
  assert.equal(validLayout(liquid, []), false);
});

test("30 lab devices and computers have unique IDs, previews, library classification and tray width", () => {
  assert.equal(labDevices.length, 30);
  assert.equal(new Set(devices.map((d) => d.id)).size, 40);
  assert.equal(new Set(devices.map((d) => d.name)).size, 40);
  for (const family of labFamilies) {
    assert.equal(labDevices.filter((d) => d.family === family).length, 5);
  }
  for (const d of labDevices) {
    assert.ok(
      existsSync(new URL("./equipment/" + d.id + ".webp", import.meta.url)),
      d.id,
    );
    assert.equal(
      classifyModelGroup("Reference · " + d.name),
      isComputer(d) ? "it" : "embedded",
      d.id,
    );
    assert.ok(
      d.widthMm <= RACK_CHASSIS_WIDTH_MM,
      `${d.id} widthMm ${d.widthMm}`,
    );
    for (const rack of cabinets.filter(supportsRack)) {
      assert.ok(canMount(rack, [], { id: d.id, unit: 1 }), d.id);
      assert.ok(
        !canMount(rack, [], { id: d.id, unit: unitCount(rack) - d.units + 2 }),
      );
    }
  }
});

test("computers are searchable by family or model in either picker", () => {
  const ids = (q: string) =>
    labDevices.filter((d) => matchesDevice(d, q)).map((d) => d.id);
  assert.equal(ids("embedded").length, 20);
  assert.equal(ids("computer").length, 10);
  assert.deepEqual(ids("ultrabook"), ["ultrabook-13"]);
  assert.deepEqual(ids("compact desktop"), ["compact-desktop"]);
  assert.deepEqual(ids("small-form-factor"), ["sff-pc"]);
});
