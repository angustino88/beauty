import type { IDashboardRackItem } from "../../spaces/room/types.ts";
import type { RackPlacement } from "./rackPlacement.ts";

/**
 * Optimistic rack edits: a mount, move or unmount shows at once, then the server's answer either confirms it (the
 * room layout reloads with it) or rolls it back. Each confirmed edit can be undone with the reverse call.
 */

/** Pending edits by equipment: the unit where it is being put, or null while it is being unmounted. */
export type RackOverrides = ReadonlyMap<number, IDashboardRackItem | null>;

export interface RackEdit {
  equipmentId: number;
  name: string;
  /** Where the unit was (null: not in this rack) and where it went (null: unmounted). */
  before: IDashboardRackItem | null;
  after: IDashboardRackItem | null;
}

export type RackRequest =
  | { kind: "mount"; equipmentId: number; placement: RackPlacement }
  | { kind: "unmount"; equipmentId: number };

export function placedItem(
  base: Pick<IDashboardRackItem, "equipment_id" | "sku" | "name" | "category" | "power_draw_w"> &
    Partial<Pick<IDashboardRackItem, "visual_model_id">>,
  placement: RackPlacement,
): IDashboardRackItem {
  return {
    ...base,
    rack_unit: placement.unit,
    rack_unit_height: placement.height,
    rack_face: placement.face,
    mount_type: placement.mountType,
    zero_u_side: placement.mountType === "zero_u" ? (placement.zeroUSide ?? null) : null,
    depth_mm: placement.depthMm ?? null,
    shelf_offset_mm: placement.mountType === "shelf" ? (placement.shelfOffsetMm ?? null) : null,
  };
}

export function applyOverrides(items: readonly IDashboardRackItem[], overrides: RackOverrides): IDashboardRackItem[] {
  if (!overrides.size) return [...items];
  const shown = items.filter((item) => !overrides.has(item.equipment_id));
  for (const item of overrides.values()) if (item) shown.push(item);
  return shown.sort((a, b) => a.rack_unit - b.rack_unit || a.equipment_id - b.equipment_id);
}

function samePlace(a: IDashboardRackItem | undefined, b: IDashboardRackItem) {
  return (
    a !== undefined &&
    a.rack_unit === b.rack_unit &&
    a.rack_unit_height === b.rack_unit_height &&
    a.rack_face === b.rack_face &&
    (a.mount_type ?? "rails") === (b.mount_type ?? "rails")
  );
}

/** Drop the edits the server's items already show. */
export function settleOverrides(overrides: RackOverrides, serverItems: readonly IDashboardRackItem[]): RackOverrides {
  const byId = new Map(serverItems.map((item) => [item.equipment_id, item]));
  const left = new Map<number, IDashboardRackItem | null>();
  for (const [id, item] of overrides) {
    const server = byId.get(id);
    const settled = item === null ? server === undefined : samePlace(server, item);
    if (!settled) left.set(id, item);
  }
  return left.size === overrides.size ? overrides : left;
}

/** The call that puts a unit back where it was before an edit. */
export function undoRequest(edit: RackEdit): RackRequest {
  if (!edit.before) return { kind: "unmount", equipmentId: edit.equipmentId };
  const before = edit.before;
  return {
    kind: "mount",
    equipmentId: edit.equipmentId,
    placement: {
      unit: before.rack_unit,
      height: before.rack_unit_height,
      face: before.rack_face === "rear" ? "rear" : "front",
      mountType: before.mount_type ?? "rails",
      zeroUSide: before.zero_u_side ?? null,
      depthMm: before.depth_mm ?? null,
      shelfOffsetMm: before.shelf_offset_mm ?? null,
    },
  };
}

export function describeEdit(edit: RackEdit) {
  const where = (item: IDashboardRackItem) =>
    `U${item.rack_unit}${item.rack_unit_height > 1 ? `–${item.rack_unit + item.rack_unit_height - 1}` : ""} ${item.rack_face}`;
  if (!edit.before && edit.after) return `Mounted ${edit.name} at ${where(edit.after)}`;
  if (edit.before && !edit.after) return `Unmounted ${edit.name} from ${where(edit.before)}`;
  if (edit.before && edit.after) return `Moved ${edit.name} to ${where(edit.after)}`;
  return edit.name;
}
