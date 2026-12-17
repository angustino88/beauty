import type { IDashboardRackItem, RackMountType } from "../../spaces/room/types.ts";

/**
 * Where a unit may go in a rack, checked in the browser before the server is asked. The rules mirror the backend
 * (`place_equipment`): the server stays the final authority and its error is shown when it refuses.
 */

/** Posts, doors and cable space take this much of a rack's depth (the backend's RACK_DEPTH_CLEARANCE_MM). */
export const RACK_DEPTH_CLEARANCE_MM = 120;
/** A unit at least this heavy belongs in the lower half of the rack. */
export const HEAVY_UNIT_KG = 20;

export interface RackPlacement {
  unit: number;
  height: number;
  face: "front" | "rear";
  mountType: RackMountType;
  zeroUSide?: "left" | "right" | null;
  depthMm?: number | null;
  shelfOffsetMm?: number | null;
}

export interface RackState {
  units: number;
  /** Outer depth of the rack (station layout), when known. */
  depthMm: number | null;
  items: readonly IDashboardRackItem[];
  /** Benches mounted as shelves: they take their units on both faces. */
  shelves: readonly { unit: number; height: number; name: string }[];
  powerCapacityW: number | null;
  maxLoadKg: number | null;
  loadInstalledKg: number;
}

/** What is known about the unit being placed; `equipmentId` is left out of the checks (a move). */
export interface PlacedUnit {
  equipmentId: number | null;
  name: string;
  powerW?: number | null;
  weightKg?: number | null;
}

export interface PlacementCheck {
  ok: boolean;
  /** Reasons the server would refuse the placement. */
  errors: string[];
  /** Allowed, but worth a second look. */
  warnings: string[];
}

export function usableDepthMm(depthMm: number | null) {
  return depthMm ? depthMm - RACK_DEPTH_CLEARANCE_MM : null;
}

export function itemPlacement(item: IDashboardRackItem): RackPlacement {
  return {
    unit: item.rack_unit,
    height: item.rack_unit_height,
    face: item.rack_face === "rear" ? "rear" : "front",
    mountType: item.mount_type ?? "rails",
    zeroUSide: item.zero_u_side ?? null,
    depthMm: item.depth_mm ?? null,
    shelfOffsetMm: item.shelf_offset_mm ?? null,
  };
}

function overlaps(a: { unit: number; height: number }, b: { unit: number; height: number }) {
  return a.unit < b.unit + b.height && b.unit < a.unit + a.height;
}

function span(unit: number, height: number) {
  return height > 1 ? `U${unit}–${unit + height - 1}` : `U${unit}`;
}

function label(item: IDashboardRackItem) {
  return item.name || item.sku;
}

export function checkPlacement(rack: RackState, placement: RackPlacement, unit: PlacedUnit): PlacementCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const top = placement.unit + placement.height - 1;
  if (placement.unit < 1 || placement.height < 1 || top > rack.units) {
    errors.push(`${span(placement.unit, placement.height)} does not fit: this rack has ${rack.units}U.`);
  }
  const usable = usableDepthMm(rack.depthMm);
  const others = rack.items.filter((item) => item.equipment_id !== unit.equipmentId);
  const zeroU = placement.mountType === "zero_u";

  if (zeroU) {
    if (!placement.zeroUSide) errors.push("Choose the side channel (left or right) for a 0U unit.");
    const clash = others.find(
      (item) =>
        item.mount_type === "zero_u" &&
        item.zero_u_side === placement.zeroUSide &&
        overlaps(item_(item), placement),
    );
    if (clash) errors.push(`The ${placement.zeroUSide} side channel is used by ${label(clash)} there.`);
  } else {
    if (placement.zeroUSide) errors.push("Only a 0U unit has a side channel.");
    if (placement.shelfOffsetMm != null && placement.mountType !== "shelf") {
      errors.push("Only a unit standing on a shelf has a shelf offset.");
    }
    const shelf = rack.shelves.find((item) => overlaps(item, placement));
    if (shelf) errors.push(`${span(shelf.unit, shelf.height)} is the shelf ${shelf.name}.`);
    const offset = placement.shelfOffsetMm ?? 0;
    if (placement.depthMm != null && usable != null && placement.depthMm + offset > usable) {
      errors.push(`The unit is too deep: this rack has ${usable} mm of usable depth.`);
    }
    for (const item of others) {
      if (item.mount_type === "zero_u" || !overlaps(item_(item), placement)) continue;
      const face = item.rack_face === "rear" ? "rear" : "front";
      if (face === placement.face) {
        errors.push(`${span(item.rack_unit, item.rack_unit_height)} is used by ${label(item)} on the ${face}.`);
        continue;
      }
      const theirs = item.depth_mm;
      if (placement.depthMm == null || theirs == null || usable == null) {
        errors.push(
          `${label(item)} uses these units on the ${face}. Units can share them only when the rack depth and both ` +
            "unit depths are known.",
        );
      } else if (placement.depthMm + offset + theirs + (item.shelf_offset_mm ?? 0) > usable) {
        errors.push(`${label(item)} uses these units on the ${face}, and the two do not fit in ${usable} mm.`);
      }
    }
  }

  // Load and power: the server does not refuse these, so they are warnings.
  const moving = rack.items.find((item) => item.equipment_id === unit.equipmentId);
  const draw = rack.items.reduce((sum, item) => sum + (item.power_draw_w ?? 0), 0) - (moving?.power_draw_w ?? 0);
  const total = draw + (unit.powerW ?? 0);
  if (rack.powerCapacityW && total > rack.powerCapacityW) {
    warnings.push(`Rated draw would be ${Math.round(total)} W, above the rack's ${rack.powerCapacityW} W.`);
  }
  if (rack.maxLoadKg != null && unit.weightKg != null && !moving) {
    const load = rack.loadInstalledKg + unit.weightKg;
    if (load > rack.maxLoadKg) warnings.push(`Load would be ${round1(load)} kg, above the rack's ${rack.maxLoadKg} kg.`);
  }
  if (unit.weightKg != null && unit.weightKg >= HEAVY_UNIT_KG && placement.unit > rack.units / 2 && !zeroU) {
    warnings.push(`${round1(unit.weightKg)} kg is heavy for ${span(placement.unit, placement.height)}: mount it in the lower half.`);
  }
  return { ok: errors.length === 0, errors, warnings };
}

function item_(item: IDashboardRackItem) {
  return { unit: item.rack_unit, height: item.rack_unit_height };
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

/**
 * Power per feed. With A and B feeds the load is assumed split evenly (the API sends no per-feed reading), and
 * if one feed fails the other carries all of it; `perFeedCapacityW` is half the rated power.
 */
export function feedLoad(items: readonly IDashboardRackItem[], powerCapacityW: number | null) {
  const totalW = items.reduce((sum, item) => sum + (item.power_draw_w ?? 0), 0);
  const perFeedCapacityW = powerCapacityW ? powerCapacityW / 2 : null;
  return {
    totalW,
    perFeedW: totalW / 2,
    onOneFeedW: totalW,
    perFeedCapacityW,
    survivesFeedLoss: perFeedCapacityW == null ? null : totalW <= perFeedCapacityW,
  };
}
