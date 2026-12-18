import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { stationVisual } from "./stationVisual.ts";
import { toStationData, deriveNotifications } from "./stationMapper.ts";
import { mapStationApiItem } from "../../spaces/station/mapper.ts";

describe("station type rendering pipeline", () => {
  it("preserves API type, dimensions, and orientation through the map model", () => {
    const data = toStationData(
      mapStationApiItem({
        id: 1,
        name: "Test table",
        type: { id: 2, name: "ESD Workbench" },
        width_mm: 1600,
        depth_mm: 700,
        height_mm: 900,
        orientation_degrees: 90,
      }),
      [0, 0, 0],
      "A1",
    );
    assert.equal(data.modelKind, "table");
    assert.equal(data.stationType, "ESD Workbench");
    assert.deepEqual(data.dimensions, [1.6, 0.9, 0.7]);
    assert.equal(data.rotation, -Math.PI / 2);
    assert.equal(data.temperature, null);
    assert.equal(data.status, "unknown");
  });
  it("recognizes common station types and safely handles missing/custom types", () => {
    for (const [name, expected] of [
      ["Server Rack", "rack"],
      ["Table", "table"],
      ["Storage Cabinet", "cabinet"],
      ["Shelving", "shelf"],
      ["Custom chamber", "generic"],
    ]) {
      assert.equal(
        stationVisual({ type: { id: 1, name } }).modelKind,
        expected,
      );
    }
    assert.equal(stationVisual({ type: null }).modelKind, "generic");
  });
  it("fits large footprints without distorting proportions, ignores invalid dimensions", () => {
    const {
      dimensions: [w, h, d],
    } = stationVisual({ width_mm: 6000, height_mm: 3000, depth_mm: 2000 });
    assert.ok(Math.hypot(w, d) <= 1.900001);
    assert.equal(w / h, 2);
    assert.equal(w / d, 3);
    const invalid = stationVisual({
      width_mm: -10,
      depth_mm: NaN,
      height_mm: Infinity,
    });
    assert.ok(invalid.dimensions.every((n) => Number.isFinite(n) && n > 0));
  });
  it("keeps a station's real size in its grid cell and shrinks it only when it cannot turn there", () => {
    const rack = { width_mm: 600, height_mm: 2000, depth_mm: 1200 };
    assert.deepEqual(stationVisual(rack).dimensions, [0.6, 2, 1.2]);
    assert.deepEqual(stationVisual(rack, { cell: [4, 3] }).dimensions, [0.6, 2, 1.2]);
    const [w, , d] = stationVisual(rack, { cell: [1, 1] }).dimensions;
    assert.ok(Math.abs(Math.hypot(w, d) - 0.95) < 1e-9);
    assert.deepEqual(stationVisual(rack, { trueScale: true, cell: [1, 1] }).dimensions, [0.6, 2, 1.2]);
  });
  it("keeps zero measurements and flags known alarms even with partial telemetry", () => {
    const empty = toStationData(mapStationApiItem({ id: 1 }), null, null);
    const zero = toStationData(
      mapStationApiItem({ id: 2, temperature: 0, humidity: 0, power_usage: 0 }),
      null,
      null,
    );
    const alarm = toStationData(
      mapStationApiItem({ id: 3, temperature: 60 }),
      null,
      null,
    );
    assert.equal(zero.status, "ok");
    assert.equal(alarm.status, "critical");
    assert.deepEqual(deriveNotifications([empty, zero, alarm]), {
      ok: 1,
      warning: 0,
      critical: 1,
      unknown: 1,
    });
  });
});

it("a dashboard reader uses the mapped station type, measured dimensions and inherits yaw from its slot", () => {
  const station = mapStationApiItem({ id: 7, name: "Electronics workbench" });
  const info = {
    type: { id: 13, name: "Workbench" },
    layout: { width_mm: 2100, height_mm: 900, depth_mm: 750, orientation_degrees: 0 },
  };
  const render = toStationData(station, [1, 0, 0], "S1", { trueScale: true, info, slotRotation: Math.PI / 2 });
  assert.equal(render.modelKind, "table");
  assert.deepEqual(render.dimensions, [2.1, 0.9, 0.75]);
  assert.equal(render.stationTypeId, 13);
  assert.equal(render.rotation, Math.PI / 2);

  const overridden = toStationData(station, [1, 0, 0], "S1", {
    trueScale: true, info: { ...info, layout: { ...info.layout, orientation_degrees: 45 } },
    slotRotation: Math.PI / 2,
  });
  assert.equal(overridden.rotation, -Math.PI / 4);
});

describe("station kind from the API", () => {
  it("uses the backend kind and falls back to the type name for older APIs", async () => {
    const { apiStationKind, guessStationKind } = await import("./stationVisual.ts");
    // "Test" alone matches no word; the backend knows the type is a 42U rack.
    const named = { width_mm: null, height_mm: null, depth_mm: null };
    assert.equal(stationVisual({ ...named, type: { name: "ST-TYPE-001 Test", kind: "rack" } }).modelKind, "rack");
    assert.equal(stationVisual({ ...named, type: { name: "Server rack", kind: "table" } }).modelKind, "table");
    assert.equal(stationVisual({ ...named, type: { name: "Lab workbench" } }).modelKind, "table");
    assert.equal(stationVisual({ ...named, type: { name: "Odd", kind: "spaceship" } }).modelKind, "generic");
    assert.equal(stationVisual({ ...named, type: { name: "Odd" } }, { kind: { value: "cabinet" } }).modelKind, "cabinet");
    assert.equal(apiStationKind({ value: "shelf" }), "shelf");
    assert.equal(apiStationKind(null), null);
    assert.equal(guessStationKind("ST-TYPE-001 42U Test Rack"), "rack");
  });

  it("reads the station API's kind choice through the station mapper", () => {
    const data = toStationData(
      mapStationApiItem({ id: 7, name: "Test Station 001", type: { id: 1, name: "Bay" }, kind: { value: "rack", label: "Rack" } }),
      [0, 0, 0],
      "A1",
    );
    assert.equal(data.modelKind, "rack");
  });
});
