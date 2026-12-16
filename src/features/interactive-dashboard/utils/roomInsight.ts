import type { DcimNodeKind, RoomDcimTopology } from "../api/dcimTopologyApi.ts";
import type { StationData } from "../types.ts";
import type { CapacityMatch, RoomRollup } from "./dcimMetrics.ts";
import type { SimulatedStationState } from "./dcimSimulation.ts";

/** One capacity bar of the room panel. `missing` explains why the API cannot fill it yet. */
export interface CapacityBar {
  key: "space" | "power" | "cooling" | "load";
  label: string;
  used: number;
  total: number;
  unit: string;
  ratio: number | null;
  missing?: string;
}

function bar(key: CapacityBar["key"], label: string, used: number, total: number, unit: string, missing: string): CapacityBar {
  return total > 0
    ? { key, label, used, total, unit, ratio: used / total }
    : { key, label, used, total, unit, ratio: null, missing };
}

/**
 * Space (rack units), IT power, cooling and floor load of the room, from the room roll-up and the topology
 * summaries. Floor load uses the stations' rated loads; the room's own floor rating is not in the API.
 */
export function roomCapacityBars(
  rollup: RoomRollup,
  topology: Pick<RoomDcimTopology, "thermal_summary"> | null | undefined,
  stations: readonly StationData[],
): CapacityBar[] {
  const loadUsed = stations.reduce((sum, station) => sum + (station.capacity?.load_installed_kg ?? 0), 0);
  const loadRated = stations.reduce((sum, station) => sum + (station.capacity?.max_load_kg ?? 0), 0);
  const thermal = topology?.thermal_summary;
  return [
    bar("space", "Space", rollup.usedRackUnits, rollup.totalRackUnits, "U", "No rack has a height in units yet."),
    // Live metered load when stations report power; else installed plus reserved power.
    bar("power", rollup.livePowerKw != null ? "IT power · live" : "IT power · allocated",
      rollup.livePowerKw ?? rollup.totalPowerAllocatedW / 1000, rollup.totalPowerCapacityW / 1000, "kW",
      "No station has a rated power capacity yet."),
    bar("cooling", "Cooling", (thermal?.heat_load_w ?? 0) / 1000, (thermal?.cooling_capacity_w ?? 0) / 1000, "kW",
      "No cooling unit with a rated capacity in the room topology."),
    bar("load", "Rated load", loadUsed, loadRated, "kg", "No station has a rated load yet."),
  ];
}

/** How a capacity ratio reads, so colour is never the only signal. */
export function capacityLevel(ratio: number | null): "ok" | "high" | "critical" | "unknown" {
  if (ratio == null) return "unknown";
  if (ratio >= 0.9) return "critical";
  if (ratio >= 0.75) return "high";
  return "ok";
}

/** Topology node kinds behind each switchable layer of the room panel. */
export const LAYER_KINDS = {
  cooling: ["crac", "crah"],
  power: ["ups", "pdu", "busway"],
  trays: ["cable_tray", "patch_panel"],
} as const satisfies Record<string, readonly DcimNodeKind[]>;

export type InfrastructureLayerKey = keyof typeof LAYER_KINDS;

/** Node counts per layer, for the layer switches. */
export function layerCounts(topology: Pick<RoomDcimTopology, "nodes" | "containment_zones"> | null | undefined) {
  const nodes = topology?.nodes ?? [];
  const count = (kinds: readonly DcimNodeKind[]) => nodes.filter((node) => kinds.includes(node.kind.value)).length;
  return {
    containment: topology?.containment_zones.length ?? 0,
    cooling: count(LAYER_KINDS.cooling),
    power: count(LAYER_KINDS.power),
    trays: count(LAYER_KINDS.trays),
  };
}

/** Node kinds hidden by the switched-off layers. */
export function hiddenNodeKinds(visible: Record<InfrastructureLayerKey, boolean>): Set<DcimNodeKind> {
  return new Set(
    (Object.keys(LAYER_KINDS) as InfrastructureLayerKey[]).filter((key) => !visible[key]).flatMap((key) => LAYER_KINDS[key]),
  );
}

/** The nodes on one feed bus ("fail feed A" fails all of them in the What-If simulation). */
export function feedNodeIds(topology: Pick<RoomDcimTopology, "nodes"> | null | undefined, feed: "feed_a" | "feed_b"): number[] {
  return (topology?.nodes ?? []).filter((node) => node.power_feed.value === feed).map((node) => node.id);
}

/** Power on each feed of one station, and what the other feed carries if one fails. */
export interface StationFeedSplit {
  feeds: { feed: "feed_a" | "feed_b"; label: "A" | "B"; kw: number; active: boolean }[];
  /** Total load in kW, carried by one feed when the other fails. */
  totalKw: number;
  capacityKw: number | null;
  /** Share of the station's rated power the remaining feed carries after one feed fails. */
  failoverRatio: number | null;
  /** True when the load is allocated or assumed, not measured. */
  estimated: boolean;
  redundant: boolean;
}

/**
 * Splits the simulated station load evenly over its configured feeds (the API has no per-feed reading).
 * With two feeds, a failure moves the whole load to the other one.
 */
export function stationFeedSplit(
  simulated: SimulatedStationState | undefined,
  station: Pick<StationData, "capacity">,
): StationFeedSplit | null {
  if (!simulated || !simulated.configuredFeeds.length) return null;
  const totalKw = simulated.baseLoadW / 1000;
  const share = totalKw / simulated.configuredFeeds.length;
  const capacityKw = station.capacity?.power_capacity_w ? station.capacity.power_capacity_w / 1000 : null;
  return {
    feeds: simulated.configuredFeeds.map((feed) => ({
      feed,
      label: feed === "feed_a" ? "A" : "B",
      kw: share,
      active: simulated.activeFeeds.includes(feed),
    })),
    totalKw,
    capacityKw,
    failoverRatio: capacityKw ? totalKw / capacityKw : null,
    estimated: simulated.loadSource !== "measured",
    redundant: simulated.configuredFeeds.length > 1,
  };
}

/** Rank (1 = best) of each station that fits a find-space request, in the planner's order. */
export function fitRanks(matches: readonly CapacityMatch[]): Map<number, number> {
  const ranks = new Map<number, number>();
  for (const match of matches) if (match.fits) ranks.set(match.station.id, ranks.size + 1);
  return ranks;
}
