import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SavedLayout } from "../benchLayoutApi.ts";
import { DEFAULT_FOOTPRINT, DEFAULT_SURFACE } from "./benchGeometry.ts";
import { beginDraft, editDraft, isDirty, legacyPositions, rebaseDraft, stepDraft } from "./benchLayoutDraft.ts";

const empty: SavedLayout = {
  bench_id: 12, revision: "v0", version: 0, surfaces: [{ ...DEFAULT_SURFACE, compartment_id: null, holds: null, mount_visual_model_id: null, clear_height_mm: null }], updated_by: null,
  updated_at: null, can_edit: true, warnings: [], items: [1, 2].map(id => ({
    assignment_id: id + 10, equipment_id: id, category: null, footprint_mm: DEFAULT_FOOTPRINT, height_mm: null, dimensions_source: { value: "default", label: "Generic default" }, position: null,
    is_out_of_bounds: false,
  })),
};
const front = { x_mm: 300, y_mm: 100, rotation_deg: 0, level: 0 };
const back = { ...front, y_mm: 600 };
const remote: SavedLayout = {
  ...empty, version: 1, revision: "v1", items: empty.items.map(item => ({ ...item, position: back })),
};

describe("bench layout draft", () => {
  it("discards a redo branch after another move and only marks actual changes", () => {
    const original = beginDraft(empty);
    const first = editDraft(original, { 1: front });
    assert.equal(editDraft(first, { 1: { ...front } }), first);
    const undone = stepDraft(first, "undo");
    assert.equal(isDirty(undone), false);
    assert.deepEqual(stepDraft(undone, "redo").positions[1], front);
    assert.equal(editDraft(undone, { 1: back }).redo.length, 0);
  });

  it("rebases only locally changed positions, including explicit resets", () => {
    const draft = editDraft(beginDraft(empty), { 1: front });
    const merged = rebaseDraft(draft, remote)!;
    assert.deepEqual(merged.positions, { 1: front, 2: back });
    assert.equal(merged.base.revision, "v1");
    const reset = editDraft(merged, { 1: null });
    assert.deepEqual(rebaseDraft(reset, remote)!.positions, { 1: null, 2: back });
  });

  it("rejects reapplication across assignment replacement, disappearance, and surface resize", () => {
    const draft = editDraft(beginDraft(empty), { 1: front, 2: back });
    assert.equal(rebaseDraft(draft, { ...remote, items: [
      { ...remote.items[0], assignment_id: 102 }, remote.items[1],
    ] }), null);
    assert.equal(rebaseDraft(draft, { ...remote, items: [remote.items[0]] }), null);
    assert.equal(rebaseDraft(draft, { ...remote, surfaces: [{ ...DEFAULT_SURFACE, compartment_id: null, holds: null, mount_visual_model_id: null, clear_height_mm: null, depth_mm: 400 }] }), null);
    assert.equal(draft.positions[2], back);
  });

  it("imports only valid active devices on an empty layout and converts front to positive scene Z", () => {
    const local = JSON.stringify({ 1: [0, 0.5], 2: [-1, 0], 3: [0, 0] });
    assert.deepEqual(legacyPositions(local, empty), {
      1: { x_mm: 800, y_mm: 50, level: 0, rotation_deg: 0 },
    });
    assert.deepEqual(legacyPositions(local, remote), {});
    assert.deepEqual(legacyPositions("truncated", empty), {});
    assert.deepEqual(legacyPositions(local, { ...empty, items: [] }), {});
  });
});
