import { useEffect, useMemo, useRef, useState } from 'react';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useApplyRequisitionLineChangesMutation } from '../api';
import { cellValue, sameValue, type CellValue } from '../sheet';
import {
  chunk,
  isEmptyBatch,
  mergeKnown,
  prepareBatch,
  restorableChanges,
  QUEUE_TTL_MS,
  type CellConflict,
  type StoredQueue,
  type LineEdit,
  type LinePatch,
  type SheetChange,
} from '../sheetSync';
import type { IRequisitionItem, SheetField } from '../types';

/** The server takes at most 200 changes per request. */
const BATCH_LIMIT = 200;
const RETRY_DELAYS_MS = [1_000, 3_000, 8_000];
const HISTORY_LIMIT = 100;

type HistoryEntry =
  | { kind: 'cell'; itemId: number; field: SheetField; before: CellValue; after: CellValue }
  | { kind: 'created'; itemId: number }
  | { kind: 'deleted'; line: IRequisitionItem };

type Origin = 'edit' | 'undo' | 'redo';

interface Group {
  id: number;
  changes: SheetChange[];
  origin: Origin;
  /** Undo and redo skip cells someone else changed since; edits ask. */
  onConflict: 'ask' | 'skip';
  attempts: number;
}

export interface SyncStatus {
  saving: boolean;
  /** Changes queued or being sent. */
  pending: number;
  failed: number;
  offline: boolean;
  lastSavedAt: number | null;
}

const cellKey = (itemId: number, field: SheetField) => `${itemId}:${field}`;

const errorStatus = (err: unknown) =>
  err && typeof err === 'object' && 'status' in err ? (err as { status: unknown }).status : undefined;

/** Network failures and server errors are worth retrying; a refusal (4xx) is not. */
const isTransient = (err: unknown) => {
  const status = errorStatus(err);
  return typeof status !== 'number' || status >= 500 || status === 408 || status === 429;
};

/** Values to show until the server has them: queued, in flight or failed. */
function overlayOf(groups: readonly Group[]): Map<string, CellValue> {
  const overlay = new Map<string, CellValue>();
  for (const group of groups) {
    for (const change of group.changes) {
      if (change.kind !== 'update') continue;
      for (const [field, value] of Object.entries(change.patch)) overlay.set(cellKey(change.itemId, field as SheetField), value as CellValue);
    }
  }
  return overlay;
}

function inverse(entries: readonly HistoryEntry[], known: ReadonlyMap<number, IRequisitionItem>): SheetChange[] {
  const changes: SheetChange[] = [];
  for (const entry of [...entries].reverse()) {
    if (entry.kind === 'cell') {
      changes.push({
        kind: 'update',
        itemId: entry.itemId,
        patch: { [entry.field]: entry.before },
        expected: { [entry.field]: entry.after },
      });
    } else if (entry.kind === 'created') {
      const line = known.get(entry.itemId);
      if (line) changes.push({ kind: 'delete', itemId: entry.itemId, version: line.version ?? 1 });
    } else {
      const { line } = entry;
      changes.push({
        kind: 'create',
        patch: {
          description: line.description,
          quantity: line.quantity,
          unit: cellValue(line, 'unit'),
          unit_price: cellValue(line, 'unit_price'),
          purpose: cellValue(line, 'purpose'),
          priority_id: cellValue(line, 'priority_id'),
          notes: cellValue(line, 'notes'),
        },
      });
    }
  }
  return changes;
}

const TAB_KEY = 'lm:sheet-tab';

/** This tab's id: it survives a reload of the tab (sessionStorage), so the tab picks up its own unsaved changes. */
function currentTab(): string {
  try {
    let id = sessionStorage.getItem(TAB_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random()).slice(2);
      sessionStorage.setItem(TAB_KEY, id);
    }
    return id;
  } catch {
    return 'tab';
  }
}

function readStore(key: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Saves (or clears) one tab's unsaved changes and drops entries older than a day. Storage errors are ignored. */
function writeStore(key: string, tab: string, entry: StoredQueue | null) {
  try {
    const all = readStore(key);
    if (entry) all[tab] = entry;
    else delete all[tab];
    const now = Date.now();
    for (const [name, value] of Object.entries(all)) {
      const at = (value as { at?: unknown } | null)?.at;
      if (typeof at !== 'number' || now - at > QUEUE_TTL_MS) delete all[name];
    }
    if (Object.keys(all).length) localStorage.setItem(key, JSON.stringify(all));
    else localStorage.removeItem(key);
  } catch {
    // Private mode or a full quota: saving still works, only a reload would lose the queue.
  }
}

interface Options {
  requisitionId: number;
  currency: string;
  /** Lines as last loaded from the server, in display order. */
  lines: readonly IRequisitionItem[];
  enabled: boolean;
  /** The lines have loaded: queued changes wait for them so they are checked against real versions. */
  ready: boolean;
  /** Where unsaved changes survive a reload (per requisition and person); null keeps them in memory only. */
  storageKey: string | null;
  /** Called after each saved batch, also when the sheet was closed meanwhile: reload what else shows the lines. */
  onSaved?: () => void;
}

/**
 * The sheet's writes. Every change (a typed cell, a paste, a clear, undo, a removal) joins one ordered queue and is
 * sent as a batch against the newest version of each line, over the values the person saw:
 * - a cell someone else changed meanwhile is never overwritten: edits ask, undo/redo skip it;
 * - network and server failures retry with backoff, pause while offline, then stay listed with Retry;
 * - leaving the page with unsaved changes asks first.
 */
export function useSheetSync({ requisitionId, currency, lines, enabled, ready, storageKey, onSaved }: Options) {
  const [apply] = useApplyRequisitionLineChangesMutation();
  const [tab] = useState(currentTab);
  // Changes this tab had not saved before a reload or crash are queued again first.
  const [restored] = useState(() =>
    storageKey && enabled ? restorableChanges(readStore(storageKey)[tab], Date.now()) : { changes: [], unsureCreates: 0 },
  );
  const [groups, setGroups] = useState<Group[]>(() =>
    chunk(restored.changes, BATCH_LIMIT).map((changes, index) => ({
      id: index + 1,
      changes,
      origin: 'edit' as const,
      onConflict: 'ask' as const,
      attempts: 0,
    })),
  );
  const [failed, setFailed] = useState<Group[]>([]);
  const [conflicts, setConflicts] = useState<CellConflict[]>([]);
  const [saved, setSaved] = useState<{ known: Map<number, IRequisitionItem>; created: number[]; deleted: number[] }>({
    known: new Map(),
    created: [],
    deleted: [],
  });
  const [inFlight, setInFlight] = useState(false);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [history, setHistory] = useState<{ undo: HistoryEntry[][]; redo: HistoryEntry[][] }>({ undo: [], redo: [] });
  const nextId = useRef(groups.length + 1);
  useEffect(() => {
    if (restored.changes.length) {
      notify.info(`Restored ${restored.changes.length} unsaved change${restored.changes.length === 1 ? '' : 's'}`, {
        description: 'Saving them now. A cell someone else changed meanwhile will ask you first.',
      });
    }
    if (restored.unsureCreates) {
      notify.warning(`${restored.unsureCreates} new line${restored.unsureCreates === 1 ? '' : 's'} may not have been saved`, {
        description: 'The connection was lost while adding them. Check the list before adding them again.',
      });
    }
  }, [restored]);
  const failedRef = useRef(failed);
  useEffect(() => {
    failedRef.current = failed;
  }, [failed]);

  const known = useMemo(() => mergeKnown(saved.known, lines), [saved.known, lines]);
  const onSavedRef = useRef(onSaved);
  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);
  const knownRef = useRef(known);
  useEffect(() => {
    knownRef.current = known;
  }, [known]);

  // A line we created is shown until the server lists it; from then on the list decides, so a later removal by
  // someone else hides it. Every id the server has listed is remembered (adjusting state while rendering, as React
  // recommends for state derived from props), so the order of the save answer and the reload does not matter.
  const [listedLines, setListedLines] = useState(lines);
  const [everListed, setEverListed] = useState<ReadonlySet<number>>(() => new Set(lines.map((line) => line.id)));
  if (listedLines !== lines) {
    setListedLines(lines);
    if (lines.some((line) => !everListed.has(line.id))) setEverListed(new Set([...everListed, ...lines.map((line) => line.id)]));
  }

  // Lines in display order: the server's list, our new lines until it lists them, without our removals.
  const rows = useMemo(() => {
    const removed = new Set(saved.deleted);
    return [
      ...lines.filter((line) => !removed.has(line.id)).map((line) => known.get(line.id) ?? line),
      ...saved.created.filter((id) => !everListed.has(id) && !removed.has(id)).flatMap((id) => known.get(id) ?? []),
    ];
  }, [lines, known, saved.created, saved.deleted, everListed]);

  const overlay = useMemo(() => overlayOf([...failed, ...groups]), [failed, groups]);
  const failedKeys = useMemo(() => new Set(overlayOf(failed).keys()), [failed]);

  const submit = (changes: SheetChange[], origin: Origin = 'edit') => {
    if (!enabled || changes.length === 0) return;
    const parts = chunk(changes, BATCH_LIMIT).map((part) => ({
      id: nextId.current++,
      changes: part,
      origin,
      onConflict: origin === 'edit' ? ('ask' as const) : ('skip' as const),
      attempts: 0,
    }));
    setGroups((previous) => [...previous, ...parts]);
  };

  const record = (origin: Origin, entries: HistoryEntry[]) => {
    if (entries.length === 0) return;
    setHistory((previous) => {
      const push = (stack: HistoryEntry[][]) => [...stack, entries].slice(-HISTORY_LIMIT);
      if (origin === 'undo') return { undo: previous.undo, redo: push(previous.redo) };
      if (origin === 'redo') return { undo: push(previous.undo), redo: previous.redo };
      return { undo: push(previous.undo), redo: [] };
    });
  };

  /** Sends one group; returns the changes that should be tried again (transient failure), or null when done. */
  const send = async (group: Group): Promise<Group | null> => {
    const entries: HistoryEntry[] = [];
    const newConflicts: CellConflict[] = [];
    let pending: SheetChange[] = group.changes;
    let skipped = 0;
    for (let round = 0; round < 3 && pending.length; round += 1) {
      const prepared = prepareBatch(pending, knownRef.current, currency);
      if (group.onConflict === 'ask') newConflicts.push(...prepared.conflicts);
      else skipped += prepared.conflicts.length;
      if (prepared.removed.length) notify.warning('Someone removed a line you were editing', { description: 'Those changes were not saved.' });
      if (isEmptyBatch(prepared.body)) break;
      let result;
      try {
        result = await apply({ requisitionId, body: prepared.body }).unwrap();
      } catch (err) {
        if (isTransient(err)) return { ...group, changes: pending, attempts: group.attempts + 1 };
        notify.error('Changes not saved', { description: getApiErrorMessage(err, 'Check the values and try again.') });
        break;
      }
      onSavedRef.current?.();
      const touched = [...result.updated, ...result.created, ...result.conflicts.flatMap((c) => (c.current ? [c.current] : []))];
      knownRef.current = mergeKnown(knownRef.current, touched);
      setSaved((previous) => ({
        known: mergeKnown(previous.known, touched),
        created: [...previous.created, ...result.created.map((line) => line.id)],
        deleted: [...previous.deleted, ...result.deleted],
      }));
      const conflicted = new Set(result.conflicts.map((c) => c.item_id));
      let created = 0;
      for (const change of prepared.sent) {
        if (change.kind === 'create') {
          const line = result.created[created++];
          if (line) entries.push({ kind: 'created', itemId: line.id });
        } else if (change.kind === 'delete' && !conflicted.has(change.itemId)) {
          const line = knownRef.current.get(change.itemId);
          if (line) entries.push({ kind: 'deleted', line });
        } else if (change.kind === 'update' && !conflicted.has(change.itemId)) {
          for (const [field, after] of Object.entries(change.patch)) {
            entries.push({ kind: 'cell', itemId: change.itemId, field: field as SheetField, before: change.expected[field as SheetField] ?? null, after: after as CellValue });
          }
        }
      }
      // Lines that moved on while the request was in flight: rebase over the saved line, or ask.
      pending = [];
      for (const conflict of result.conflicts) {
        const change = prepared.sent.find((c) => c.kind !== 'create' && c.itemId === conflict.item_id);
        if (!change || change.kind === 'create') continue;
        if (conflict.reason !== 'changed' || !conflict.current) {
          notify.warning(conflict.reason === 'locked' ? 'A line with allocated resources cannot change' : 'Someone removed a line you changed');
          continue;
        }
        if (change.kind === 'delete') {
          notify.warning('A line changed before it could be removed', { description: 'Review it, then remove it again.' });
          continue;
        }
        pending.push(change as LineEdit);
      }
    }
    if (newConflicts.length) setConflicts((previous) => [...previous.filter((c) => !newConflicts.some((n) => n.itemId === c.itemId && n.field === c.field)), ...newConflicts]);
    if (skipped) notify.info(`${skipped} cell${skipped === 1 ? '' : 's'} changed by someone else ${skipped === 1 ? 'was' : 'were'} left as they are`);
    record(group.origin, entries);
    setLastSavedAt(Date.now());
    return null;
  };

  // The queue: one group at a time, in order; paused while offline. The lock is a ref so that marking the request
  // in flight does not re-run (and cancel) the effect that sent it.
  const head = groups[0];
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!head || busy.current || offline || !ready) return;
    busy.current = true;
    const run = async () => {
      setInFlight(true);
      const retry = await send(head);
      if (!mounted.current) return;
      if (retry && retry.attempts <= RETRY_DELAYS_MS.length) {
        window.setTimeout(() => {
          busy.current = false;
          if (!mounted.current) return;
          setGroups((previous) => [retry, ...previous.slice(1)]);
          setInFlight(false);
        }, RETRY_DELAYS_MS[retry.attempts - 1]);
        return;
      }
      if (retry) setFailed((previous) => [...previous, { ...retry, attempts: 0 }]);
      busy.current = false;
      setGroups((previous) => previous.slice(1));
      setInFlight(false);
    };
    window.setTimeout(() => void run(), 0);
    // `send` reads the latest state through refs and setters; the queue advances on its head only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [head, offline, ready]);

  // Keep what is not saved yet in the browser, so a reload or crash does not lose it.
  useEffect(() => {
    if (!storageKey) return;
    const sending = inFlight && groups[0] ? groups[0].changes : [];
    const waiting = [...(inFlight ? groups.slice(1) : groups), ...failed].flatMap((group) => group.changes);
    writeStore(storageKey, tab, waiting.length || sending.length ? { at: Date.now(), changes: waiting, sending } : null);
  }, [storageKey, tab, groups, failed, inFlight]);

  useEffect(() => {
    const onOnline = () => {
      setOffline(false);
      // Back online: try what failed again.
      const waiting = failedRef.current;
      if (waiting.length) {
        setFailed([]);
        setGroups((queue) => [...queue, ...waiting]);
      }
    };
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const unsaved = groups.length + failed.length > 0;
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const retryFailed = () => {
    setGroups((queue) => [...queue, ...failed]);
    setFailed([]);
  };

  const discardFailed = () => setFailed([]);

  const resolveConflict = (conflict: CellConflict, useMine: boolean) => {
    setConflicts((previous) => previous.filter((c) => !(c.itemId === conflict.itemId && c.field === conflict.field)));
    if (!useMine) return;
    const line = knownRef.current.get(conflict.itemId);
    if (!line) return;
    submit([
      {
        kind: 'update',
        itemId: conflict.itemId,
        patch: { [conflict.field]: conflict.mine } as LinePatch,
        expected: { [conflict.field]: cellValue(line, conflict.field) } as LinePatch,
      },
    ]);
  };

  const undo = () => {
    const entries = history.undo.at(-1);
    if (!entries) return false;
    setHistory((previous) => ({ undo: previous.undo.slice(0, -1), redo: previous.redo }));
    submit(inverse(entries, knownRef.current), 'undo');
    return true;
  };

  const redo = () => {
    const entries = history.redo.at(-1);
    if (!entries) return false;
    setHistory((previous) => ({ undo: previous.undo, redo: previous.redo.slice(0, -1) }));
    submit(inverse(entries, knownRef.current), 'redo');
    return true;
  };

  /** What a cell shows: the person's unsaved value, else the newest saved one. */
  const valueOf = (line: IRequisitionItem, field: SheetField): CellValue => {
    const key = cellKey(line.id, field);
    return overlay.has(key) ? (overlay.get(key) as CellValue) : cellValue(line, field);
  };

  const stateOf = (line: IRequisitionItem, field: SheetField): 'failed' | 'saving' | undefined => {
    const key = cellKey(line.id, field);
    if (failedKeys.has(key)) return 'failed';
    if (overlay.has(key) && !sameValue(overlay.get(key) as CellValue, cellValue(line, field))) return 'saving';
    return undefined;
  };

  const status: SyncStatus = {
    saving: groups.length > 0 || inFlight,
    pending: groups.reduce((sum, group) => sum + group.changes.length, 0),
    failed: failed.reduce((sum, group) => sum + group.changes.length, 0),
    offline,
    lastSavedAt,
  };

  return {
    rows,
    known,
    valueOf,
    stateOf,
    submit,
    conflicts,
    resolveConflict,
    status,
    retryFailed,
    discardFailed,
    undo,
    redo,
    canUndo: history.undo.length > 0,
    canRedo: history.redo.length > 0,
  };
}
