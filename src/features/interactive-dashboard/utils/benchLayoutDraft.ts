import type { SavedLayout } from "../benchLayoutApi.ts";
import { clampPosition, fitsSurface, type BenchLayout, type BenchPosition } from "./benchGeometry.ts";

export type LayoutDraft = {
  base: SavedLayout;
  positions: BenchLayout;
  undo: BenchLayout[];
  redo: BenchLayout[];
};

export function savedPositions(saved: SavedLayout): BenchLayout {
  return Object.fromEntries(saved.items.map(item => [item.equipment_id, item.position]));
}

export function beginDraft(base: SavedLayout): LayoutDraft {
  return { base, positions: savedPositions(base), undo: [], redo: [] };
}

function samePosition(a: BenchPosition | null, b: BenchPosition | null) {
  return a === b || (!!a && !!b && a.x_mm === b.x_mm && a.y_mm === b.y_mm &&
    a.rotation_deg === b.rotation_deg && a.level === b.level);
}

export function isDirty(draft: LayoutDraft) {
  return draft.base.items.some(item => !samePosition(item.position, draft.positions[item.equipment_id]));
}

export function editDraft(draft: LayoutDraft, changes: BenchLayout): LayoutDraft {
  if (Object.entries(changes).every(([id, position]) => samePosition(draft.positions[Number(id)], position))) return draft;
  return { ...draft, positions: { ...draft.positions, ...changes }, undo: [...draft.undo, draft.positions], redo: [] };
}

export function stepDraft(draft: LayoutDraft, direction: "undo" | "redo"): LayoutDraft {
  const stack = draft[direction];
  const next = stack.at(-1);
  if (!next) return draft;
  const other = direction === "undo" ? "redo" : "undo";
  return { ...draft, positions: next, [direction]: stack.slice(0, -1), [other]: [...draft[other], draft.positions] };
}

// Reapply only intentional local edits. A returning device has a new assignment and must
// never inherit its old position. Reconciliation is all-or-nothing so no edit silently disappears.
export function rebaseDraft(draft: LayoutDraft, current: SavedLayout): LayoutDraft | null {
  const assignments = new Map(current.items.map(item => [item.assignment_id, item]));
  const changes: BenchLayout = {};
  for (const item of draft.base.items) {
    const target = draft.positions[item.equipment_id];
    if (samePosition(item.position, target)) continue;
    const live = assignments.get(item.assignment_id);
    if (!live || live.equipment_id !== item.equipment_id) return null;
    if (target) {
      const surface = current.surfaces.find(level => level.level === target.level);
      if (!surface || !fitsSurface(target, surface, live.footprint_mm)) return null;
    }
    changes[item.equipment_id] = target;
  }
  return editDraft(beginDraft(current), changes);
}

export function legacyPositions(raw: string | null, saved: SavedLayout): BenchLayout {
  const surface = saved.surfaces.find(s => s.level === 0);
  if (!raw || !surface || saved.items.some(item => item.position)) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || !parsed || Array.isArray(parsed)) return {};
  const entries = parsed as Record<string, unknown>;
  const positions: BenchLayout = {};
  for (const item of saved.items) {
    const point = entries[String(item.equipment_id)];
    if (!Array.isArray(point) || point.length !== 2 ||
      !point.every(n => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 0.5)) continue;
    const position = clampPosition({
      x_mm: Math.round((point[0] + 0.5) * surface.width_mm),
      y_mm: Math.round((0.5 - point[1]) * surface.depth_mm),
      rotation_deg: 0, level: 0,
    }, surface, item.footprint_mm);
    if (fitsSurface(position, surface, item.footprint_mm)) positions[item.equipment_id] = position;
  }
  return positions;
}
