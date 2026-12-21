import assert from "node:assert/strict";
import { test } from "node:test";
import type { History } from "@/features/telemetry/types";
import type { StationData } from "../types";
import { buildReplay, replayWindow, stationsAt } from "./telemetryReplay.ts";

const T0 = "2026-12-15T10:00:00Z";
const T1 = "2026-12-15T11:00:00Z";

function series(type: string, id: number, metric: string, points: [string, string][]) {
  return {
    target: { type, id, name: `${type} ${id}` },
    metric: { id: metric, name: metric },
    unit: "",
    channel: null,
    points: points.map(([observed_at, value]) => ({ observed_at, value, min: value, max: value })),
  };
}

const HISTORY = {
  target: { type: "room", id: 7, name: "Hall" },
  resolution: { value: "1h", label: "1 hour" },
  starts_at: T0,
  ends_at: T1,
  series: [
    series("station", 1, "temperature_c", [[T1, "24.5000"], [T0, "22.0000"]]),
    series("station", 2, "temperature_c", [[T1, "30.1000"]]),
    series("bench", 9, "temperature_c", [[T0, "40.0000"]]),
    series("station", 1, "power_w", [[T0, "3200.0000"]]),
  ],
} as unknown as History;

test("a replay keeps station series of one metric on a shared hourly timeline", () => {
  const replay = buildReplay(HISTORY, "temperature_c");
  assert.ok(replay);
  assert.deepEqual(replay.times, [T0, T1]);
  assert.deepEqual(replay.byStation.get(1), [22, 24.5]);
  assert.deepEqual(replay.byStation.get(2), [null, 30.1]);
  assert.equal(replay.byStation.has(9), false);
  assert.equal(buildReplay(undefined, "temperature_c"), null);
  assert.equal(buildReplay(HISTORY, "humidity_percent"), null);
});

test("stations take the replayed value at a bucket; power is shown in kW", () => {
  const stations = [
    { id: 1, temperature: 99, powerUsage: 9 },
    { id: 3, temperature: 21, powerUsage: 1 },
  ] as unknown as StationData[];
  const temps = stationsAt(stations, buildReplay(HISTORY, "temperature_c"), 0);
  assert.deepEqual(temps.map((station) => station.temperature), [22, null]);
  assert.deepEqual(temps.map((station) => station.powerUsage), [9, 1]);
  const power = stationsAt(stations, buildReplay(HISTORY, "power_w"), 5);
  assert.deepEqual(power.map((station) => station.powerUsage), [3.2, null]);
  assert.equal(stationsAt(stations, null, 0), stations);
});

test("the replay window is the last 24 whole hours", () => {
  assert.deepEqual(replayWindow(new Date("2026-12-16T13:46:19Z")), {
    observed_at_gte: "2026-12-15T13:00:00.000Z",
    observed_at_lt: "2026-12-16T13:00:00.000Z",
  });
});
