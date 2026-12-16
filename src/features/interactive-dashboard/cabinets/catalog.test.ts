import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cabinets,
  depthOf,
  findModel,
  heightOf,
  unitCount,
  widthMmOf,
  widthOf,
} from "./catalog.ts";
import {
  CABINET_DEPTH_MAX_MM,
  CABINET_DEPTH_MIN_MM,
  CABINET_WIDTH_STD_MM,
  CABINET_WIDTH_WIDE_MM,
  RACK_U_MM,
} from "./dimensions.ts";

test("all 32 cabinet presets have unique IDs, names, layouts and standard meter dimensions", () => {
  assert.equal(cabinets.length, 32);
  assert.equal(new Set(cabinets.map((m) => m.id)).size, cabinets.length);
  assert.equal(new Set(cabinets.map((m) => m.name)).size, cabinets.length);
  assert.equal(
    new Set(cabinets.map((m) => JSON.stringify(m.banks))).size,
    cabinets.length,
  );
  for (const model of cabinets) {
    assert.equal(findModel(model.id), model);
    const widthMm = widthMmOf(model);
    assert.ok(
      widthMm === CABINET_WIDTH_STD_MM || widthMm === CABINET_WIDTH_WIDE_MM,
      `${model.id} widthMm ${widthMm}`,
    );
    assert.ok(
      model.depthMm >= CABINET_DEPTH_MIN_MM &&
        model.depthMm <= CABINET_DEPTH_MAX_MM,
      `${model.id} depthMm ${model.depthMm}`,
    );
    assert.equal(widthOf(model), widthMm / 1000);
    assert.equal(depthOf(model), model.depthMm / 1000);
    const expectedHeight = (200 + unitCount(model) * RACK_U_MM) / 1000;
    assert.ok(Math.abs(heightOf(model) - expectedHeight) < 1e-9, model.name);
  }
});
