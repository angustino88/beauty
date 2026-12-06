import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyScene, sceneRoomConditions } from "./stationMapper.ts";
import type { StationData } from "../types";
import type { MetricState, SceneStation } from "../../telemetry/types";

const station = {
  id: 7,
  name: "R1",
  temperature: 20,
  humidity: 40,
  powerUsage: 0.5,
  status: "ok",
} as StationData;

function metric(value: string | null, level: MetricState["level"]["value"] = "ok"): MetricState {
  return { value, observed_at: null, is_stale: false, level: { value: level, label: level }, capacity: null, channel_count: 1 };
}

function scene(metrics: SceneStation["metrics"], level: MetricState["level"]["value"]): SceneStation {
  return {
    id: 7,
    name: "R1",
    metrics,
    level: { value: level, label: level },
    children: { benches_with_telemetry: 0, equipment_with_telemetry: 0, worst_level: { value: "unknown", label: "Unknown" } },
  };
}

describe("applyScene", () => {
  it("takes the newest observation as the station's freshness", () => {
    const at = (value: string, observed_at: string) => ({ ...metric(value), observed_at });
    const merged = applyScene(
      { ...station, conditionsAt: "2026-01-01T00:00:00Z" },
      scene({ power_w: at("5", "2026-12-05T10:00:05Z"), temperature_c: at("21", "2026-12-05T10:00:09Z") }, "ok"),
    );
    assert.equal(merged.conditionsAt, "2026-12-05T10:00:09Z");
  });

  it("keeps the client fallback when the scene has no row for the station", () => {
    assert.equal(applyScene(station, undefined), station);
  });

  it("takes the server's values, converting watts to kW, and the server's level", () => {
    const merged = applyScene(station, scene({ power_w: metric("1700.0000", "warning"), temperature_c: metric("24.5") }, "warning"));
    assert.equal(merged.powerUsage, 1.7);
    assert.equal(merged.temperature, 24.5);
    assert.equal(merged.humidity, 40); // not in the scene: the station's own value stays
    assert.equal(merged.sensorCount, 2);
    assert.equal(merged.status, "warning");
  });

  it("reports unknown when the server knows nothing, rather than the client's ok", () => {
    assert.equal(applyScene(station, scene({}, "unknown")).status, "unknown");
  });
});

describe("sceneRoomConditions", () => {
  it("reads the room's values in the top bar's units", () => {
    const room = { id: 1, name: "Lab", metrics: { power_w: metric("2500"), humidity_percent: metric("55.25") }, level: { value: "ok" as const, label: "OK" } };
    assert.deepEqual(sceneRoomConditions(room), { temperature: null, humidity: 55.25, powerKw: 2.5, level: "ok" });
    assert.equal(sceneRoomConditions(undefined), null);
  });
});
