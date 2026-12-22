import type { StorageCompartment } from "../models/api.ts";
import type { StationPosition } from "../../spaces/room/stationContents.ts";
import type { StationData } from "../types.ts";
import type { Surface } from "./benchGeometry.ts";
import { rackShelves, type RackShelf } from "./rackShelves.ts";
import { resolveItemPosition } from "./storageLayout.ts";

type Bench = StationPosition["benches"][number];
export type StationDevice = Bench["equipment"][number];

/** One bench tier, or one compartment of stored units, drawn on its compartment's floor in the station model. */
export interface InteriorTier {
  key: string;
  compartment: StorageCompartment;
  bench: Bench;
  level: number;
}

/** What the room view draws inside a station; every unit is in exactly one of the lists. */
export interface StationInterior {
  /** Contents in compartments you can see into, at their real place. */
  tiers: InteriorTier[];
  /** Benches of a rack with rack units, drawn at their units. */
  shelves: RackShelf[];
  /** Units in a drawer or behind a door, shown as tiles on the front of that compartment. */
  fronts: { compartment: StorageCompartment; devices: StationDevice[] }[];
  /** Units with no known place in the station, or in a closed bay of a rack with rack units: tiles on its front. */
  tiles: StationDevice[];
}

/** A shelf or tray with no door in front of it. */
function isOpenCompartment(compartment: StorageCompartment): boolean {
  return (compartment.kind === "shelf" || compartment.kind === "tray") && compartment.door_nodes.length === 0;
}

/** Stored units of one compartment as a bench whose only tier is the compartment floor. */
function storedBench(compartment: StorageCompartment, units: readonly StationDevice[]): Bench {
  const surface: Surface = {
    level: 0, name: compartment.label, width_mm: compartment.width_mm, depth_mm: compartment.depth_mm, height_mm: 0,
    origin_x_mm: 0, origin_y_mm: 0, source: "storage_compartment", compartment_id: compartment.id,
  };
  const items = units.map((unit) => ({
    equipment_id: unit.id, footprint_mm: unit.footprint_mm, position: unit.station_placement?.position ?? null,
  }));
  return {
    id: -1,
    name: compartment.label,
    visual_model_id: null,
    surfaces: [surface],
    equipment: units.map((unit, index) => ({
      ...unit,
      // The same place the storage inspector shows, saved or automatic.
      bench_assignment: {
        id: -unit.id, role: "", position: index, is_monitored: false, assigned_at: "",
        layout: { ...resolveItemPosition(items[index], items, compartment), level: 0 },
      },
    })),
  };
}

/**
 * Sort a station's contents by how the room can show them. `compartments` are those of the loaded station model;
 * leave them out for the schematic, which has none. Benches on tables and unclassified stations are drawn on top
 * of the station, so they are not repeated here.
 */
export function stationInterior(
  station: Pick<StationData, "modelKind" | "capacity" | "slots" | "rackItems" | "storedItems">,
  compartments: readonly StorageCompartment[] = [],
): StationInterior {
  const byId = new Map(compartments.map((compartment) => [compartment.id, compartment]));
  const tiers: InteriorTier[] = [];
  const tiles: StationDevice[] = [];
  const closed = new Map<string, StationDevice[]>();
  const units = station.modelKind === "rack" ? station.capacity?.rack_units ?? 0 : 0;
  const addClosed = (compartment: StorageCompartment, devices: readonly StationDevice[]) => {
    // The front of a rack with rack units shows what is mounted there, which would hide tiles behind it.
    if (units) tiles.push(...devices);
    else closed.set(compartment.id, [...(closed.get(compartment.id) ?? []), ...devices]);
  };
  let shelves: RackShelf[] = [];

  if (station.modelKind !== "table" && station.modelKind !== "generic") {
    const inCompartments = new Set<number>();
    const benches = (station.slots ?? []).flatMap((slot) => slot.benches);
    for (const bench of benches) {
      const surfaces = bench.surfaces ?? [];
      const places = surfaces.map((surface) => ({ surface, compartment: byId.get(surface.compartment_id ?? "") }));
      if (!places.length || places.some(({ compartment }) => !compartment)) continue;
      if (!places.some(({ compartment }) => compartment && isOpenCompartment(compartment))) continue;
      inCompartments.add(bench.id);
      const levels = new Set(surfaces.map((surface) => surface.level));
      const levelOf = (device: StationDevice) => {
        const level = device.bench_assignment?.layout?.level;
        return level != null && levels.has(level) ? level : 0;
      };
      if (!levels.has(0)) tiles.push(...bench.equipment.filter((device) => levelOf(device) === 0));
      for (const { surface, compartment } of places) {
        const devices = bench.equipment.filter((device) => levelOf(device) === surface.level);
        if (!compartment || !devices.length) continue;
        if (isOpenCompartment(compartment)) {
          // The whole bench, so units with no saved place are spread as in the bench inspector.
          tiers.push({ key: `bench-${bench.id}-${surface.level}`, compartment, bench, level: surface.level });
        } else addClosed(compartment, devices);
      }
    }
    const rest = (station.slots ?? []).map((slot) => ({
      ...slot, benches: slot.benches.filter((bench) => !inCompartments.has(bench.id)),
    }));
    if (units) shelves = rackShelves(units, rest, station.rackItems);
    const onShelves = new Set(shelves.map((shelf) => shelf.bench.id));
    for (const bench of rest.flatMap((slot) => slot.benches)) {
      if (!onShelves.has(bench.id)) tiles.push(...bench.equipment);
    }
  }

  const stored = new Map<string, StationDevice[]>();
  for (const unit of station.storedItems ?? []) {
    const compartment = byId.get(unit.station_placement?.compartment_id ?? "");
    if (!compartment) tiles.push(unit);
    else if (isOpenCompartment(compartment)) {
      stored.set(compartment.id, [...(stored.get(compartment.id) ?? []), unit]);
    } else addClosed(compartment, [unit]);
  }
  for (const [id, units] of stored) {
    const compartment = byId.get(id)!;
    tiers.push({ key: `stored-${id}`, compartment, bench: storedBench(compartment, units), level: 0 });
  }
  const fronts = [...closed].map(([id, devices]) => ({ compartment: byId.get(id)!, devices }));
  return { tiers, shelves, fronts, tiles };
}

/** More tiles than this are too small to tell apart; the station panel lists every unit. */
export const MAX_FRONT_TILES = 40;

export interface FrontTile {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Lay `count` tiles out in rows standing on the floor of a `width` × `height` area whose bottom centre is the origin. */
export function frontTiles(count: number, width: number, height: number): FrontTile[] {
  const shown = Math.min(count, MAX_FRONT_TILES);
  if (shown <= 0 || width <= 0 || height <= 0) return [];
  // About two and a half times as wide as high, like a device front.
  const columns = Math.min(shown, Math.max(1, Math.round(Math.sqrt((shown * width) / (height * 2.5)))));
  const rows = Math.ceil(shown / columns);
  const cellWidth = width / columns;
  const cellHeight = Math.min(height / rows, cellWidth * 0.6);
  return Array.from({ length: shown }, (_, index) => ({
    x: ((index % columns) + 0.5) * cellWidth - width / 2,
    y: (rows - Math.floor(index / columns) - 0.5) * cellHeight,
    width: cellWidth * 0.86,
    height: cellHeight * 0.78,
  }));
}

/** Units in a station: on its benches, mounted in its rack and stored in it, each counted once. */
export function stationDeviceCount(
  station: Pick<StationData, "slots" | "rackItems" | "storedItems" | "storageItemsCount">,
): number {
  const ids = new Set([
    ...(station.slots ?? []).flatMap((slot) => slot.benches.flatMap((bench) => bench.equipment.map((unit) => unit.id))),
    ...(station.rackItems ?? []).map((item) => item.equipment_id),
  ]);
  // The API counts stored units even when an older version does not list them.
  return ids.size + Math.max(station.storageItemsCount ?? 0, station.storedItems?.length ?? 0);
}
