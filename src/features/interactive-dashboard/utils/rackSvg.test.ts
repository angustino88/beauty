import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IDashboardRackItem } from "../../spaces/room/types.ts";
import { escapeXml, rackElevationSvg } from "./rackSvg.ts";

const base = { sku: "S", category: null, power_draw_w: null } as const;
const items: IDashboardRackItem[] = [
  { ...base, equipment_id: 1, name: "Core <switch> & co", rack_unit: 40, rack_unit_height: 1, rack_face: "front" },
  { ...base, equipment_id: 2, name: "Patch rear", rack_unit: 41, rack_unit_height: 1, rack_face: "rear" },
  {
    ...base,
    equipment_id: 3,
    name: "PDU A",
    rack_unit: 1,
    rack_unit_height: 30,
    rack_face: "rear",
    mount_type: "zero_u",
    zero_u_side: "left",
  },
];

describe("rackElevationSvg", () => {
  const svg = rackElevationSvg({ name: "Rack B07", units: 42, items, shelves: [{ unit: 20, height: 2, name: "Shelf A" }] });

  it("draws both faces with U numbers and a title", () => {
    assert.match(svg, /^<\?xml/);
    assert.match(svg, />FRONT</);
    assert.match(svg, />REAR</);
    assert.match(svg, /<title>Rack B07 rack elevation<\/title>/);
    assert.equal((svg.match(/class="n">42</g) ?? []).length, 2);
  });

  it("escapes names and marks units seen from the other face", () => {
    assert.match(svg, /Core &#60;switch&#62; &#38; co/);
    assert.match(svg, /class="tb">Patch rear \(rear\)/);
    assert.match(svg, /class="tb">Core &#60;switch&#62; &#38; co \(front\)/);
  });

  it("draws shelves on both faces and 0U units only on their face", () => {
    assert.equal((svg.match(/Shelf · Shelf A/g) ?? []).length, 2);
    assert.equal((svg.match(/PDU A \(0U\)/g) ?? []).length, 1);
  });

  it("escapes every XML special character", () => {
    assert.equal(escapeXml(`a<b>&"'`), "a&#60;b&#62;&#38;&#34;&#39;");
  });
});
