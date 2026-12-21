import type { StationData } from "../types.ts";
import { STATION_THRESHOLDS } from "../config/stationThresholds.ts";
import { capacityUse } from "./overlays.ts";
import { rackShelves, shelfOccupancy } from "./rackShelves.ts";

export interface FreeURange {
  startU: number;
  endU: number;
  sizeU: number;
}

export interface RoomRollup {
  stationCount: number;
  rackCount: number;
  totalPowerCapacityW: number;
  totalPowerAllocatedW: number;
  powerUtilization: number | null;
  livePowerKw: number | null;
  totalRackUnits: number;
  usedRackUnits: number;
  freeRackUnits: number;
  rackUtilization: number | null;
  totalBenches: number;
  totalBenchCapacity: number;
  totalDevices: number;
  tempMin: number | null;
  tempAvg: number | null;
  tempMax: number | null;
  humidityAvg: number | null;
  liveStationCount: number;
  totalSensors: number;
}

export interface CapacityRequirement {
  requiredU: number;
  requiredPowerW: number;
  requiredWeightKg: number;
  requiredBenches: number;
  face: "front" | "rear";
}

export interface CapacityMatch {
  station: StationData;
  fits: boolean;
  reasons: string[];
  freeRanges: FreeURange[];
  maxContiguousU: number;
  freePowerW: number | null;
  freeWeightKg: number | null;
  freeBenches: number | null;
  score: number;
}

export interface StationAlert {
  id: string;
  stationId: number;
  stationName: string;
  slotCode: string | null;
  severity: "critical" | "warning";
  category: "temperature" | "humidity" | "power" | "capacity";
  title: string;
  detail: string;
}

/** Compute contiguous free U blocks for a rack face (1-indexed, bottom U = 1). */
export function findContiguousFreeU(
  totalU: number,
  items: NonNullable<StationData["rackItems"]> = [],
  face: "front" | "rear" = "front",
): FreeURange[] {
  if (totalU <= 0) return [];
  const occupied = new Uint8Array(totalU + 1);
  for (const item of items) {
    // 0U units sit in a side channel and use no rack units.
    if (item.mount_type === "zero_u") continue;
    const itemFace = (item.rack_face || "front").toLowerCase();
    if (itemFace !== face && itemFace !== "both") continue;
    const start = Math.max(1, item.rack_unit);
    const end = Math.min(totalU, item.rack_unit + Math.max(1, item.rack_unit_height) - 1);
    for (let u = start; u <= end; u++) occupied[u] = 1;
  }
  const ranges: FreeURange[] = [];
  let start: number | null = null;
  for (let u = 1; u <= totalU; u++) {
    if (!occupied[u]) {
      if (start === null) start = u;
    } else if (start !== null) {
      ranges.push({ startU: start, endU: u - 1, sizeU: u - start });
      start = null;
    }
  }
  if (start !== null) {
    ranges.push({ startU: start, endU: totalU, sizeU: totalU - start + 1 });
  }
  return ranges;
}

/** Room-wide DCIM facility rollup across all placed stations. */
export function computeRoomRollup(stations: StationData[]): RoomRollup {
  let rackCount = 0;
  let totalPowerCapacityW = 0;
  let totalPowerAllocatedW = 0;
  let livePowerSum = 0;
  let livePowerReadings = 0;
  let totalRackUnits = 0;
  let usedRackUnits = 0;
  let totalBenches = 0;
  let totalBenchCapacity = 0;
  let totalDevices = 0;
  const temps: number[] = [];
  const humidities: number[] = [];
  let liveStationCount = 0;
  let totalSensors = 0;

  for (const station of stations) {
    if (station.capacity?.rack_units) {
      rackCount += 1;
      totalRackUnits += station.capacity.rack_units;
      usedRackUnits += station.capacity.rack_units_used ?? 0;
    }
    if (station.capacity?.power_capacity_w) {
      totalPowerCapacityW += station.capacity.power_capacity_w;
      totalPowerAllocatedW +=
        (station.capacity.power_installed_w ?? 0) + (station.capacity.power_reserved_w ?? 0);
    }
    if (station.powerUsage != null) {
      livePowerSum += station.powerUsage;
      livePowerReadings += 1;
    }
    const benches = (station.slots ?? []).flatMap((slot) => slot.benches);
    totalBenches += station.benchCount ?? benches.length;
    totalBenchCapacity += station.benchCapacity ?? 0;
    const seenIds = new Set<number>();
    for (const bench of benches) {
      for (const eq of bench.equipment) {
        if (!seenIds.has(eq.id)) {
          seenIds.add(eq.id);
          totalDevices += 1;
        }
      }
    }
    for (const item of station.rackItems ?? []) {
      if (!seenIds.has(item.equipment_id)) {
        seenIds.add(item.equipment_id);
        totalDevices += 1;
      }
    }
    if (station.storageItemsCount && !seenIds.size) {
      totalDevices += station.storageItemsCount;
    } else if (station.storageItemsCount && !benches.length && !station.rackItems?.length) {
      totalDevices += station.storageItemsCount;
    }
    if (station.temperature != null) temps.push(station.temperature);
    if (station.humidity != null) humidities.push(station.humidity);
    if (station.conditionsAt) {
      liveStationCount += 1;
      totalSensors += station.sensorCount ?? 0;
    }
  }

  return {
    stationCount: stations.length,
    rackCount,
    totalPowerCapacityW,
    totalPowerAllocatedW,
    powerUtilization: totalPowerCapacityW > 0 ? totalPowerAllocatedW / totalPowerCapacityW : null,
    livePowerKw: livePowerReadings > 0 ? livePowerSum : null,
    totalRackUnits,
    usedRackUnits,
    freeRackUnits: Math.max(0, totalRackUnits - usedRackUnits),
    rackUtilization: totalRackUnits > 0 ? usedRackUnits / totalRackUnits : null,
    totalBenches,
    totalBenchCapacity,
    totalDevices,
    tempMin: temps.length ? Math.min(...temps) : null,
    tempAvg: temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null,
    tempMax: temps.length ? Math.max(...temps) : null,
    humidityAvg: humidities.length ? humidities.reduce((a, b) => a + b, 0) / humidities.length : null,
    liveStationCount,
    totalSensors,
  };
}

/** Check whether a requirement has any active constraint. */
export function hasCapacityRequirement(req: CapacityRequirement): boolean {
  return (
    req.requiredU > 0 ||
    req.requiredPowerW > 0 ||
    req.requiredWeightKg > 0 ||
    req.requiredBenches > 0
  );
}

/** Evaluate every station against a What-If DCIM deployment requirement. */
export function matchCapacityPlan(
  stations: StationData[],
  req: CapacityRequirement,
  /** Slot code → why it is excluded (reserved or blocked): stations there never fit. */
  excludedSlotCodes?: ReadonlyMap<string, string>,
): CapacityMatch[] {
  return stations
    .map((station) => {
      const reasons: string[] = [];
      const excluded = station.slotCode ? excludedSlotCodes?.get(station.slotCode) : undefined;
      if (excluded) reasons.push(excluded);
      const totalU = station.capacity?.rack_units ?? 0;
      const shelves = rackShelves(totalU, station.slots, station.rackItems ?? []);
      const freeRanges = findContiguousFreeU(totalU, [...(station.rackItems ?? []), ...shelfOccupancy(shelves)], req.face);
      const maxContiguousU = freeRanges.reduce((best, r) => Math.max(best, r.sizeU), 0);

      const powerRated = station.capacity?.power_capacity_w ?? null;
      const powerUsed =
        (station.capacity?.power_installed_w ?? 0) + (station.capacity?.power_reserved_w ?? 0);
      const freePowerW = powerRated != null ? Math.max(0, powerRated - powerUsed) : null;

      const weightRated = station.capacity?.max_load_kg ?? null;
      const weightUsed = station.capacity?.load_installed_kg ?? 0;
      const freeWeightKg = weightRated != null ? Math.max(0, weightRated - weightUsed) : null;

      const benchCap = station.benchCapacity ?? null;
      const benchUsed =
        station.benchCount ?? (station.slots ?? []).reduce((sum, s) => sum + s.benches.length, 0);
      const freeBenches = benchCap != null ? Math.max(0, benchCap - benchUsed) : null;

      if (req.requiredU > 0) {
        if (totalU <= 0) reasons.push("Not a rack-unit station");
        else if (maxContiguousU < req.requiredU) {
          reasons.push(`Needs ${req.requiredU}U contiguous (max ${maxContiguousU}U)`);
        }
      }
      if (req.requiredPowerW > 0) {
        if (freePowerW === null) reasons.push("No rated power capacity");
        else if (freePowerW < req.requiredPowerW) {
          reasons.push(`Needs ${req.requiredPowerW} W (${Math.round(freePowerW)} W free)`);
        }
      }
      if (req.requiredWeightKg > 0) {
        if (freeWeightKg === null) reasons.push("No rated weight limit");
        else if (freeWeightKg < req.requiredWeightKg) {
          reasons.push(`Needs ${req.requiredWeightKg} kg (${Math.round(freeWeightKg)} kg free)`);
        }
      }
      if (req.requiredBenches > 0) {
        if (freeBenches === null) reasons.push("No bench capacity configured");
        else if (freeBenches < req.requiredBenches) {
          reasons.push(`Needs ${req.requiredBenches} bench slot(s) (${freeBenches} free)`);
        }
      }

      // Rank matching stations by balanced headroom (cooler + more power/U margin).
      const uMargin = totalU > 0 ? maxContiguousU / totalU : 0;
      const pMargin = powerRated ? (freePowerW ?? 0) / powerRated : 0.5;
      const tempBonus = station.temperature != null ? Math.max(0, (45 - station.temperature) / 45) : 0.3;
      const fits = reasons.length === 0;
      const score = (fits ? 10 : 0) + uMargin * 2 + pMargin * 2 + tempBonus;

      return {
        station,
        fits,
        reasons,
        freeRanges,
        maxContiguousU,
        freePowerW,
        freeWeightKg,
        freeBenches,
        score,
      };
    })
    .sort((a, b) => Number(b.fits) - Number(a.fits) || b.score - a.score);
}

/** Build a prioritized list of environmental and capacity alerts across placed stations. */
export function deriveStationAlerts(stations: StationData[]): StationAlert[] {
  const alerts: StationAlert[] = [];
  for (const station of stations) {
    if (station.temperature != null) {
      if (station.temperature > STATION_THRESHOLDS.temperature.critical) {
        alerts.push({
          id: `${station.id}-temp-crit`,
          stationId: station.id,
          stationName: station.name,
          slotCode: station.slotCode,
          severity: "critical",
          category: "temperature",
          title: `Thermal critical · ${station.temperature.toFixed(1)} °C`,
          detail: `Exceeds ${STATION_THRESHOLDS.temperature.critical} °C limit`,
        });
      } else if (station.temperature > STATION_THRESHOLDS.temperature.warning) {
        alerts.push({
          id: `${station.id}-temp-warn`,
          stationId: station.id,
          stationName: station.name,
          slotCode: station.slotCode,
          severity: "warning",
          category: "temperature",
          title: `Elevated temperature · ${station.temperature.toFixed(1)} °C`,
          detail: `Above ${STATION_THRESHOLDS.temperature.warning} °C warning`,
        });
      }
    }

    if (station.humidity != null) {
      if (station.humidity > STATION_THRESHOLDS.humidity.critical) {
        alerts.push({
          id: `${station.id}-hum-crit`,
          stationId: station.id,
          stationName: station.name,
          slotCode: station.slotCode,
          severity: "critical",
          category: "humidity",
          title: `Humidity critical · ${Math.round(station.humidity)} %`,
          detail: `Exceeds ${STATION_THRESHOLDS.humidity.critical} % RH limit`,
        });
      } else if (station.humidity > STATION_THRESHOLDS.humidity.warning) {
        alerts.push({
          id: `${station.id}-hum-warn`,
          stationId: station.id,
          stationName: station.name,
          slotCode: station.slotCode,
          severity: "warning",
          category: "humidity",
          title: `High humidity · ${Math.round(station.humidity)} %`,
          detail: `Above ${STATION_THRESHOLDS.humidity.warning} % RH warning`,
        });
      }
    }

    const use = capacityUse(station);
    const capChecks: Array<[string, number | null]> = [
      ["Power budget", use.power],
      ["Rack U space", use.rackUnits],
      ["Weight load", use.load],
    ];
    for (const [label, share] of capChecks) {
      if (share == null) continue;
      if (share > 0.95) {
        alerts.push({
          id: `${station.id}-cap-${label}`,
          stationId: station.id,
          stationName: station.name,
          slotCode: station.slotCode,
          severity: "critical",
          category: label === "Power budget" ? "power" : "capacity",
          title: `${label} saturated · ${Math.round(share * 100)}%`,
          detail: "Above 95% rated station limit",
        });
      } else if (share > 0.8) {
        alerts.push({
          id: `${station.id}-cap-${label}`,
          stationId: station.id,
          stationName: station.name,
          slotCode: station.slotCode,
          severity: "warning",
          category: label === "Power budget" ? "power" : "capacity",
          title: `${label} high · ${Math.round(share * 100)}%`,
          detail: "Above 80% rated station limit",
        });
      }
    }
  }
  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === "critical" ? -1 : 1;
    return a.stationName.localeCompare(b.stationName);
  });
}
