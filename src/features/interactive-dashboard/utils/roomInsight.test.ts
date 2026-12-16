import assert from "node:assert/strict";
import { test } from "node:test";
import type { DcimInfrastructureNode, RoomDcimTopology } from "../api/dcimTopologyApi.ts";
import type { StationData } from "../types.ts";
import type { CapacityMatch, RoomRollup } from "./dcimMetrics.ts";
import type { SimulatedStationState } from "./dcimSimulation.ts";
import {
  capacityLevel,
  feedNodeIds,
  fitRanks,
  hiddenNodeKinds,
  layerCounts,
  roomCapacityBars,
  stationFeedSplit,
} from "./roomInsight.ts";

function node(id: number, kind: DcimInfrastructureNode["kind"]["value"], feed: DcimInfrastructureNode["power_feed"]["value"]) {
  return { id, kind: { value: kind, label: kind }, power_feed: { value: feed, label: feed } } as DcimInfrastructureNode;
}

const topology = {
  nodes: [node(1, "ups", "feed_a"), node(2, "pdu", "feed_b"), node(3, "crah", "none"), node(4, "busway", "feed_a"), node(5, "cable_tray", "none")],
  containment_zones: [{}, {}],
  thermal_summary: { cooling_capacity_w: 280_000, heat_load_w: 210_000 },
} as unknown as RoomDcimTopology;

const rollup = {
  usedRackUnits: 31,
  totalRackUnits: 42,
  totalPowerAllocatedW: 7_600,
  totalPowerCapacityW: 0,
} as RoomRollup;

test("capacity bars use the roll-up and the thermal summary, and say what is missing", () => {
  const stations = [{ capacity: { max_load_kg: 1000, load_installed_kg: 820 } }] as StationData[];
  const bars = roomCapacityBars(rollup, topology, stations);
  assert.deepEqual(bars.map((bar) => [bar.key, bar.ratio == null ? null : Math.round(bar.ratio * 100)]), [
    ["space", 74],
    ["power", null],
    ["cooling", 75],
    ["load", 82],
  ]);
  assert.match(bars[1].missing ?? "", /rated power/);
  assert.equal(capacityLevel(0.74), "ok");
  assert.equal(capacityLevel(0.82), "high");
  assert.equal(capacityLevel(0.95), "critical");
  assert.equal(capacityLevel(null), "unknown");
});

test("the IT power bar shows live metered load when stations report power", () => {
  const live = { ...rollup, totalPowerCapacityW: 16_000, livePowerKw: 12 } as RoomRollup;
  const [, power] = roomCapacityBars(live, topology, []);
  assert.equal(power.label, "IT power · live");
  assert.equal(power.ratio, 0.75);
  const [, allocated] = roomCapacityBars({ ...live, livePowerKw: null }, topology, []);
  assert.equal(allocated.label, "IT power · allocated");
  assert.equal(allocated.ratio, 7_600 / 16_000);
});

test("layer counts and hidden kinds follow the topology node kinds", () => {
  assert.deepEqual(layerCounts(topology), { containment: 2, cooling: 1, power: 3, trays: 1 });
  assert.deepEqual([...hiddenNodeKinds({ cooling: false, power: true, trays: true })].sort(), ["crac", "crah"]);
  assert.deepEqual(feedNodeIds(topology, "feed_a"), [1, 4]);
  assert.deepEqual(feedNodeIds(null, "feed_b"), []);
});

test("a dual-fed station splits its load over both feeds; one feed carries it all on failure", () => {
  const simulated = {
    baseLoadW: 7_600,
    configuredFeeds: ["feed_a", "feed_b"],
    activeFeeds: ["feed_a", "feed_b"],
    loadSource: "measured",
  } as SimulatedStationState;
  const split = stationFeedSplit(simulated, { capacity: { power_capacity_w: 8_000 } } as StationData);
  assert.ok(split);
  assert.deepEqual(split.feeds.map((feed) => [feed.label, feed.kw]), [["A", 3.8], ["B", 3.8]]);
  assert.equal(split.redundant, true);
  assert.equal(Math.round((split.failoverRatio ?? 0) * 100), 95);
  assert.equal(split.estimated, false);
  assert.equal(stationFeedSplit({ ...simulated, configuredFeeds: [] }, {} as StationData), null);
});

test("fit ranks number only the stations that fit, in planner order", () => {
  const matches = [
    { station: { id: 7 }, fits: true },
    { station: { id: 3 }, fits: true },
    { station: { id: 9 }, fits: false },
  ] as CapacityMatch[];
  assert.deepEqual([...fitRanks(matches)], [[7, 1], [3, 2]]);
});
