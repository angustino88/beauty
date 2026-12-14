import { sameValue, cellValue, type CellValue } from './sheet.ts';
import { wireMoney } from './wire.ts';
import type { IRequisitionItem, SheetField } from './types';

/**
 * The sheet's save queue, as pure functions: which version each queued change is sent against, how the batch
 * request is built, and what to do with the server's answer. The hook (`useSheetSync`) owns timing and state.
 */

export type LinePatch = Partial<Record<SheetField, CellValue>>;

/** One person's change to one line, with the values they were looking at when they made it. */
export interface LineEdit {
  kind: 'update';
  itemId: number;
  patch: LinePatch;
  /** What the person saw in each changed cell: the change is only applied over these values. */
  expected: LinePatch;
}

export interface LineCreate {
  kind: 'create';
  patch: LinePatch;
}

export interface LineRemoval {
  kind: 'delete';
  itemId: number;
  /** Version the person decided on: a line changed since is not removed. */
  version: number;
}

export type SheetChange = LineEdit | LineCreate | LineRemoval;

/** A change kept for the person to decide: their value and what is saved now. */
export interface CellConflict {
  itemId: number;
  field: SheetField;
  mine: CellValue;
  saved: CellValue;
}

/** Keeps the newest copy of each line seen from either the list query or a save response. */
export function mergeKnown(known: Map<number, IRequisitionItem>, lines: readonly IRequisitionItem[]): Map<number, IRequisitionItem> {
  const next = new Map(known);
  for (const line of lines) {
    const current = next.get(line.id);
    if (!current || (line.version ?? 0) >= (current.version ?? 0)) next.set(line.id, line);
  }
  return next;
}

const fieldsOf = (patch: LinePatch) => Object.keys(patch) as SheetField[];

/** Splits one edit into what can be sent on the newest line and the cells someone else changed meanwhile. */
export function rebase(
  edit: LineEdit,
  latest: IRequisitionItem,
): { send: LineEdit | null; conflicts: CellConflict[] } {
  const clean: LinePatch = {};
  const conflicts: CellConflict[] = [];
  for (const field of fieldsOf(edit.patch)) {
    const saved = cellValue(latest, field);
    const mine = edit.patch[field] as CellValue;
    if (sameValue(edit.expected[field] ?? null, saved)) clean[field] = mine;
    else if (!sameValue(saved, mine)) conflicts.push({ itemId: edit.itemId, field, mine, saved });
    // else: someone already saved exactly this value — nothing to send, nothing to ask.
  }
  return { send: fieldsOf(clean).length ? { ...edit, patch: clean } : null, conflicts };
}

export interface BatchBody {
  updates: Record<string, unknown>[];
  creates: Record<string, unknown>[];
  deletes: { item_id: number; version: number }[];
}

const toWireFields = (patch: LinePatch, currency: string) => {
  const body: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(patch)) {
    body[field] = field === 'unit_price' ? wireMoney(String(value ?? '0'), currency) : value;
  }
  return body;
};

export interface PreparedBatch {
  body: BatchBody;
  /** The edits as sent (rebased), in request order, for matching the answer. */
  sent: SheetChange[];
  /** Cells someone else changed since the person saw them: not sent, to be decided. */
  conflicts: CellConflict[];
  /** Lines removed before the edits could be sent. */
  removed: number[];
}

/** Builds one batch request from queued changes, sending each edit on the newest known version of its line. */
export function prepareBatch(changes: readonly SheetChange[], known: ReadonlyMap<number, IRequisitionItem>, currency: string): PreparedBatch {
  const prepared: PreparedBatch = { body: { updates: [], creates: [], deletes: [] }, sent: [], conflicts: [], removed: [] };
  // A line may appear once per request: merge queued edits of the same line (later cells win).
  const merged = new Map<number, LineEdit>();
  const order: SheetChange[] = [];
  for (const change of changes) {
    if (change.kind !== 'update') {
      order.push(change);
      continue;
    }
    const existing = merged.get(change.itemId);
    if (existing) {
      existing.patch = { ...existing.patch, ...change.patch };
      existing.expected = { ...change.expected, ...existing.expected };
    } else {
      const copy: LineEdit = { ...change, patch: { ...change.patch }, expected: { ...change.expected } };
      merged.set(change.itemId, copy);
      order.push(copy);
    }
  }
  const deleting = new Set(order.filter((c): c is LineRemoval => c.kind === 'delete').map((c) => c.itemId));
  for (const change of order) {
    if (change.kind === 'create') {
      prepared.body.creates.push({ quantity: 1, unit: 'pcs', ...toWireFields({ unit_price: '0.00', ...change.patch }, currency) });
      prepared.sent.push(change);
      continue;
    }
    const latest = known.get(change.itemId);
    if (!latest) {
      prepared.removed.push(change.itemId);
      continue;
    }
    if (change.kind === 'delete') {
      prepared.body.deletes.push({ item_id: change.itemId, version: change.version });
      prepared.sent.push(change);
      continue;
    }
    if (deleting.has(change.itemId)) continue; // the same person removes the line: its edits no longer matter
    const { send, conflicts } = rebase(change, latest);
    prepared.conflicts.push(...conflicts);
    if (send) {
      prepared.body.updates.push({ item_id: change.itemId, version: latest.version ?? 1, ...toWireFields(send.patch, currency) });
      prepared.sent.push(send);
    }
  }
  return prepared;
}

export const isEmptyBatch = (body: BatchBody) =>
  body.updates.length + body.creates.length + body.deletes.length === 0;

/** Splits a long list of changes into requests the server accepts (at most `size` changes each). */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

/** Unsaved changes kept in the browser per tab, so a reload or crash does not lose them. */
export interface StoredQueue {
  at: number;
  /** Changes not sent yet. */
  changes: SheetChange[];
  /** Changes in a request whose answer never arrived: they may or may not be saved. */
  sending: SheetChange[];
}

export const QUEUE_TTL_MS = 24 * 60 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Guards against storage written by another version of the app (or edited by hand). */
export function isSheetChange(value: unknown): value is SheetChange {
  if (!isRecord(value)) return false;
  if (value.kind === 'create') return isRecord(value.patch);
  if (value.kind === 'delete') return typeof value.itemId === 'number' && typeof value.version === 'number';
  return value.kind === 'update' && typeof value.itemId === 'number' && isRecord(value.patch) && isRecord(value.expected);
}

/**
 * What to send again after a reload. Edits and removals are always safe to resend: they only apply over the values
 * and versions the person saw, so ones already saved come back as "nothing to do". A new line whose request was
 * cut off may already exist, so it is not created twice; the person is told to check instead.
 */
export function restorableChanges(stored: unknown, now: number): { changes: SheetChange[]; unsureCreates: number } {
  if (!isRecord(stored) || typeof stored.at !== 'number' || now - stored.at > QUEUE_TTL_MS) return { changes: [], unsureCreates: 0 };
  const list = (value: unknown) => (Array.isArray(value) ? value.filter(isSheetChange) : []);
  const sending = list(stored.sending);
  return {
    changes: [...sending.filter((change) => change.kind !== 'create'), ...list(stored.changes)],
    unsureCreates: sending.filter((change) => change.kind === 'create').length,
  };
}
