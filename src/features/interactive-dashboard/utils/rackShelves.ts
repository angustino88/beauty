import type { StationPosition } from "../../spaces/room/stationContents";
import type { IDashboardRackItem } from "../../spaces/room/types";
import type { StationData } from "../types";

type StationBench = StationPosition["benches"][number];

/** A bench drawn as a shelf between the rack rails. */
export interface RackShelf {
  bench: StationBench;
  /** Label of the station position the bench belongs to. */
  positionLabel: string;
  /** Lowest unit (1 = bottom) and height in units. */
  unit: number;
  height: number;
  face: "front" | "rear";
  /** False when the backend has no position yet: the shelf is shown at the lowest free units. */
  positionSet: boolean;
}

/** Height given to a shelf with no position: a common 2U cantilever shelf. */
export const DEFAULT_SHELF_UNITS = 2;

/** A rack station the API calls a rack, but with no rack height: nothing can be mounted or drawn on rails. */
export function rackSizeMissing(station: Pick<StationData, "modelKind" | "capacity">): boolean {
  return station.modelKind === "rack" && !station.capacity?.rack_units;
}

function overlaps(low: number, high: number, used: readonly [number, number][]): boolean {
  return used.some(([unit, height]) => unit <= high && low <= unit + height - 1);
}

/** Lowest unit where `height` units are free, or `null` when the rack has no such gap. */
export function lowestFreeUnit(units: number, used: readonly [number, number][], height: number): number | null {
  for (let low = 1; low + height - 1 <= units; low += 1) {
    if (!overlaps(low, low + height - 1, used)) return low;
  }
  return null;
}

/**
 * The benches of a rack station as shelves: placed benches keep their backend position; the others are shown at
 * the lowest free units, next to mounted equipment, and marked `positionSet: false`. A bench that fits nowhere is
 * left out. Never invents a table.
 */
export function rackShelves(
  units: number,
  positions: readonly StationPosition[] | undefined,
  rackItems: readonly Pick<IDashboardRackItem, "rack_unit" | "rack_unit_height" | "mount_type">[] = [],
): RackShelf[] {
  const benches = (positions ?? []).flatMap((position) =>
    position.benches.map((bench) => ({ bench, positionLabel: position.label })),
  );
  const shelves: RackShelf[] = benches
    .filter(({ bench }) => bench.rack)
    .map(({ bench, positionLabel }) => ({
      bench,
      positionLabel,
      unit: bench.rack!.rack_unit,
      height: bench.rack!.rack_unit_height,
      face: bench.rack!.rack_face === "rear" ? "rear" : "front",
      positionSet: true,
    }));
  const used: [number, number][] = [
    ...rackItems
      .filter((item) => item.mount_type !== "zero_u")
      .map((item): [number, number] => [item.rack_unit, item.rack_unit_height]),
    ...shelves.map((shelf): [number, number] => [shelf.unit, shelf.height]),
  ];
  for (const { bench, positionLabel } of benches.filter(({ bench }) => !bench.rack)) {
    const height = DEFAULT_SHELF_UNITS;
    const unit = lowestFreeUnit(units, used, height) ?? lowestFreeUnit(units, used, 1);
    if (unit == null) continue;
    const fitted = lowestFreeUnit(units, used, height) === unit ? height : 1;
    used.push([unit, fitted]);
    shelves.push({ bench, positionLabel, unit, height: fitted, face: "front", positionSet: false });
  }
  return shelves.sort((a, b) => a.unit - b.unit);
}

/** The shelf of one bench, for the bench inspector. */
export function shelfForBench(
  benchId: number,
  units: number,
  positions: readonly StationPosition[] | undefined,
  rackItems: readonly Pick<IDashboardRackItem, "rack_unit" | "rack_unit_height">[] = [],
): RackShelf | null {
  return rackShelves(units, positions, rackItems).find((shelf) => shelf.bench.id === benchId) ?? null;
}

/**
 * Shelves as rack rows for free-space maths: a shelf spans the full depth, so it blocks its units on both faces.
 * The rows use negative ids so they never match real equipment.
 */
export function shelfOccupancy(shelves: readonly RackShelf[]): IDashboardRackItem[] {
  return shelves.flatMap((shelf) =>
    (["front", "rear"] as const).map((face) => ({
      equipment_id: -shelf.bench.id,
      sku: "",
      name: shelf.bench.name,
      category: null,
      power_draw_w: null,
      rack_unit: shelf.unit,
      rack_unit_height: shelf.height,
      rack_face: face,
    })),
  );
}
