import React, { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Button, Modal, Popconfirm, Popover, Tooltip } from 'antd';
import {
  CheckCircleFilled,
  CloseOutlined,
  DeleteOutlined,
  DisconnectOutlined,
  ExclamationCircleFilled,
  LoadingOutlined,
  QuestionCircleOutlined,
  RedoOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { syncWarning, reviewLines, money } from '../review';
import { notify } from '@/shared/notifications';
import styles from './RequisitionSheet.module.css';
import type { ILineCellChange, IRequisitionEditing, IRequisitionItem, IRequisitionPriority, IUserRef, SheetField } from '../types';
import {
  EMPTY_VIEW,
  SHEET_COLUMNS,
  UNIT_SUGGESTIONS,
  activeFilters,
  arrangeView,
  cellValue,
  columnLetter, parseAddress, rangeAddress,
  describeChange,
  displayValue,
  editValue,
  fillGrid,
  fillTarget,
  inRange,
  initials,
  isViewActive,
  parseCell,
  parseTsv,
  planClear,
  planFill,
  planPaste,
  rangeOf,
  rangeToTsv,
  rowsInView,
  sameValue,
  userColor,
  type CellRange,
  type CellValue,
  type PastePlan,
  type PasteUpdate,
  type SheetView,
} from '../sheet';
import type { CellConflict, LinePatch, SheetChange } from '../sheetSync';
import { useSheetSync } from '../hooks/useSheetSync';
import type { EditingCell, RemoteChange } from '../hooks/useRequisitionLive';
import { LineHistory } from './LineHistory';
import { SheetColumnMenu } from './SheetColumnMenu';
import { CellHoverCard, type CellHoverCardHandle } from './CellHoverCard';

const NEW_ROW = -1;

/** A cell by line id (so remote inserts and removals do not move it) and column index. */
interface Pos {
  itemId: number;
  col: number;
}

interface Edit extends Pos {
  text: string;
  /** The value the person saw when they started: the save only applies over it. */
  expected: CellValue;
  error?: string;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl';

const SHORTCUTS: [string, string][] = [
  ['Enter · F2 · type', 'Edit the cell'],
  [`${MOD}+G`, 'Go to a cell or range'],
  ['Esc', 'Cancel the edit'],
  ['Tab · Shift+Tab', 'Next / previous cell'],
  ['Shift+arrows · drag', 'Select a range'],
  [`${MOD}+arrows`, 'Jump to the edge'],
  [`${MOD}+A`, 'Select all lines'],
  ['Delete', 'Clear optional cells'],
  [`${MOD}+C · ${MOD}+V`, 'Copy and paste (works with Excel)'],
  [`${MOD}+D`, 'Fill down from the top of the selection'],
  [`${MOD}+Z · ${MOD}+Y`, 'Undo · redo your changes'],
  ['Drag the corner square', 'Fill (double-click: down to the last line)'],
];

const fmt = (value: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

const firstName = (name: string) => name.split(/\s+/)[0] || name;

const timeAgo = (at: number) => {
  const seconds = Math.round((Date.now() - at) / 1000);
  return seconds < 10 ? 'just now' : seconds < 60 ? `${seconds} s ago` : `${Math.round(seconds / 60)} min ago`;
};

const cellKey = (itemId: number, field: SheetField) => `${itemId}:${field}`;

/** A copy of a line showing the person's unsaved values, so paste and clear compare with what is on screen. */
function asShown(line: IRequisitionItem, valueOf: (line: IRequisitionItem, field: SheetField) => CellValue): IRequisitionItem {
  const value = (field: SheetField) => valueOf(line, field);
  return {
    ...line,
    description: String(value('description') ?? ''),
    quantity: Number(value('quantity')),
    unit: (value('unit') as string | null) ?? undefined,
    unit_price: String(value('unit_price') ?? '0.00'),
    purpose: (value('purpose') as string | null) ?? undefined,
    priority_id: (value('priority_id') as number | null) ?? undefined,
    notes: String(value('notes') ?? ''),
  };
}

const toEdits = (updates: PasteUpdate[]): SheetChange[] =>
  updates.map(({ item, patch, fields }) => ({
    kind: 'update',
    itemId: item.id,
    patch: patch as LinePatch,
    expected: Object.fromEntries(fields.map((field) => [field, cellValue(item, field)])) as LinePatch,
  }));

const sameOrder = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((id, i) => id === b[i]);

interface RequisitionSheetProps {
  onWarning: (warning: string) => void;
  expanded: boolean;
  onExpand: () => void;
  requisitionId: number;
  currency: string;
  lines: IRequisitionItem[];
  loading: boolean;
  /** The lines have loaded at least once. */
  ready: boolean;
  readOnly: boolean;
  priorities: IRequisitionPriority[];
  currentUserId: number | null | undefined;
  /** People with the requisition open (the caller included). */
  online: IUserRef[];
  /** Cells other people have selected or are typing in. */
  remoteEditing: IRequisitionEditing[];
  /** Lines other people changed moments ago (highlighted). */
  changes: RemoteChange[];
  /** Who last changed each cell, from the audit trail. */
  cellChanges: ILineCellChange[];
  /** The latest change by someone else, for screen readers. */
  announcement: string;
  connected: boolean;
  onEditingChange: (cell: EditingCell | null) => void;
}

/**
 * Spreadsheet editing of a draft's lines, shared live with everyone who has the requisition open.
 *
 * Saving is automatic and ordered (`useSheetSync`), survives a reload, and never overwrites a cell someone else
 * changed meanwhile. Sort and filter are this person's own view. Other people's cursors and saves appear as they
 * happen; hovering a cell tells who changed it last.
 */
export const RequisitionSheet: React.FC<RequisitionSheetProps> = ({
  requisitionId,
  currency,
  lines,
  loading,
  ready,
  readOnly,
  priorities,
  currentUserId,
  online,
  remoteEditing,
  changes,
  cellChanges,
  announcement,
  connected,
  onEditingChange,
  onWarning, expanded, onExpand,
}) => {
  const sync = useSheetSync({
    requisitionId,
    currency,
    lines,
    enabled: !readOnly,
    ready,
    storageKey: currentUserId ? `lm:sheet-queue:${requisitionId}:${currentUserId}` : null,
  });
  const [view, setView] = useState<SheetView>(EMPTY_VIEW);
  // The order the view produced when it was applied (kept until applied again, as in Excel).
  const [arranged, setArranged] = useState<{ order: number[]; existed: ReadonlySet<number> } | null>(null);
  const rows = useMemo(() => rowsInView(sync.rows, arranged?.order ?? null, arranged?.existed ?? null), [sync.rows, arranged]);
  const [cursor, setCursor] = useState<Pos | null>(null);
  const [anchor, setAnchor] = useState<Pos | null>(null);
  const [edit, setEditState] = useState<Edit | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fill, setFill] = useState<{ source: CellRange; to: { row: number; col: number } } | null>(null);
  const addressRef = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [template, setTemplate] = useState<string[][] | null>(null);
  const [unfinished, setUnfinished] = useState<Edit | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<CellHoverCardHandle>(null);
  // The edit currently open, read by event handlers (a blur after Enter must not save twice).
  const openEdit = useRef<Edit | null>(null);
  const setEdit = (next: Edit | null) => {
    openEdit.current = next;
    setEditState(next);
  };

  const rowIds = useMemo(() => [...rows.map((line) => line.id), ...(readOnly ? [] : [NEW_ROW])], [rows, readOnly]);
  const byId = useMemo(() => new Map(rows.map((line) => [line.id, line])), [rows]);
  const indexOf = (itemId: number) => rowIds.indexOf(itemId);

  // Positions whose line disappeared (removed by someone, or filtered out) fall back to nothing selected.
  const active = cursor && indexOf(cursor.itemId) >= 0 ? cursor : null;
  const range: CellRange | null = useMemo(() => {
    if (!active) return null;
    const from = anchor && rowIds.includes(anchor.itemId) ? anchor : active;
    return rangeOf({ row: rowIds.indexOf(from.itemId), col: from.col }, { row: rowIds.indexOf(active.itemId), col: active.col });
  }, [active, anchor, rowIds]);
  const multi = range !== null && (range.top !== range.bottom || range.left !== range.right);
  const selectedLines = range ? rows.slice(range.top, Math.min(range.bottom, rows.length - 1) + 1) : [];
  const fillRange = fill ? fillTarget(fill.source, fill.to, rows.length - 1) : null;
  const canFill = !readOnly && !edit && range !== null && range.top < rows.length;

  const remoteByCell = useMemo(() => {
    const map = new Map<string, IRequisitionEditing[]>();
    for (const entry of remoteEditing) {
      const key = cellKey(entry.item_id, entry.field);
      map.set(key, [...(map.get(key) ?? []), entry]);
    }
    return map;
  }, [remoteEditing]);
  const changedBy = useMemo(() => {
    const map = new Map<number, string>();
    for (const change of changes) if (change.itemId !== null) map.set(change.itemId, change.actor?.name ?? 'someone');
    return map;
  }, [changes]);
  const conflictByCell = useMemo(
    () => new Map(sync.conflicts.map((conflict) => [cellKey(conflict.itemId, conflict.field), conflict])),
    [sync.conflicts],
  );
  const history = useMemo(
    () => new Map(cellChanges.map((change) => [cellKey(change.item_id, change.field), change])),
    [cellChanges],
  );
  const others = online.filter((user) => user.id !== currentUserId);

  const cursorRow = active?.itemId;
  const cursorCol = active?.col;
  useEffect(() => {
    if (cursorRow === undefined) return;
    const cell = scrollerRef.current?.querySelector<HTMLElement>(`[data-row="${cursorRow}"][data-col="${cursorCol}"]`);
    cell?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [cursorRow, cursorCol]);

  useEffect(() => {
    if (!dragging) return undefined;
    const stop = () => setDragging(false);
    window.addEventListener('mouseup', stop);
    return () => window.removeEventListener('mouseup', stop);
  }, [dragging]);

  const focusGrid = () => scrollerRef.current?.focus({ preventScroll: true });

  const report = (pos: Pos | null, typing: boolean) => {
    if (!pos || pos.itemId === NEW_ROW) onEditingChange(null);
    else onEditingChange({ itemId: pos.itemId, field: SHEET_COLUMNS[pos.col].field, typing });
  };

  const select = (pos: Pos, extend = false) => {
    setCursor(pos);
    if (!extend) setAnchor(pos);
    report(pos, false);
  };

  const selectRange = (target: CellRange) => {
    setAnchor({ itemId: rowIds[target.top], col: target.left });
    select({ itemId: rowIds[target.bottom], col: target.right }, true);
  };

  const moveBy = (rowDelta: number, colDelta: number, extend = false, from: Pos | null = active) => {
    if (rowIds.length === 0) return;
    const row = from ? indexOf(from.itemId) : 0;
    let col = (from?.col ?? 0) + colDelta;
    let next = row + rowDelta;
    if (!extend && col >= SHEET_COLUMNS.length) {
      col = 0;
      next += 1;
    } else if (!extend && col < 0) {
      col = SHEET_COLUMNS.length - 1;
      next -= 1;
    }
    col = Math.max(0, Math.min(SHEET_COLUMNS.length - 1, col));
    next = Math.max(0, Math.min(rowIds.length - 1, next));
    select({ itemId: rowIds[next], col }, extend);
  };

  const stopEditing = (pos: Pos | null) => {
    setEdit(null);
    report(pos, false);
  };

  const startEdit = (pos: Pos, text?: string) => {
    if (readOnly) return;
    if (unfinished) {
      notify.warning('Resume or discard the unfinished cell first.');
      return;
    }
    const field = SHEET_COLUMNS[pos.col].field;
    const line = pos.itemId === NEW_ROW ? null : byId.get(pos.itemId);
    if (pos.itemId !== NEW_ROW && !line) return;
    if (line && conflictByCell.has(cellKey(line.id, field))) return; // decide the conflict first
    hoverRef.current?.hide();
    const expected = line ? sync.valueOf(line, field) : null;
    setAnchor(pos);
    setCursor(pos);
    setEdit({ ...pos, expected, text: text ?? editValue(field, expected, priorities) });
    report(pos, true);
  };

  /** Ends the edit and queues the save. Returns false (and keeps editing) when the text is not valid. */
  const commit = (current: Edit): boolean => {
    const field = SHEET_COLUMNS[current.col].field;
    const parsed = parseCell(field, current.text, priorities);
    if (current.itemId === NEW_ROW) {
      if (!current.text.trim()) {
        stopEditing(current);
        return true;
      }
      if (field !== 'description') {
        setEdit({ ...current, error: 'Start a new line with its item name' });
        return false;
      }
      if (!parsed.ok) {
        setEdit({ ...current, error: parsed.error });
        return false;
      }
      stopEditing(current);
      sync.submit([{ kind: 'create', patch: { description: parsed.value } }]);
      return true;
    }
    if (!parsed.ok) {
      setEdit({ ...current, error: parsed.error });
      return false;
    }
    stopEditing(current);
    if (!sameValue(current.expected, parsed.value)) {
      sync.submit([
        { kind: 'update', itemId: current.itemId, patch: { [field]: parsed.value }, expected: { [field]: current.expected } },
      ]);
    }
    return true;
  };

  const shownRows = () => rows.map((line) => asShown(line, sync.valueOf));

  /** Queues a paste or fill and reports what was left out. */
  const submitPlan = (plan: PastePlan, what: string) => {
    const total = plan.updates.length + plan.creates.length;
    if (total === 0) {
      notify.info(plan.errors.length ? `Nothing ${what}: ${plan.errors[0].error.toLowerCase()}` : 'Nothing to change');
      return false;
    }
    sync.submit([
      ...toEdits(plan.updates),
      ...plan.creates.map((patch): SheetChange => ({ kind: 'create', patch: patch as LinePatch })),
    ]);
    const skipped = [
      plan.errors.length && `${plan.errors.length} invalid cell${plan.errors.length === 1 ? '' : 's'}`,
      plan.skippedRows && `${plan.skippedRows} new row${plan.skippedRows === 1 ? '' : 's'} without an item name`,
    ].filter(Boolean);
    if (skipped.length) notify.warning(`Some cells were not ${what}`, { description: `${skipped.join(', ')}.` });
    return true;
  };

  const clearRange = () => {
    if (!range || readOnly) return;
    const updates = planClear(shownRows(), range, priorities);
    if (updates.length === 0) {
      if (!multi) notify.info(`${SHEET_COLUMNS[range.left].label} cannot be empty`);
      return;
    }
    sync.submit(toEdits(updates));
  };

  const fillInto = (source: CellRange, target: CellRange | null) => {
    if (!target || readOnly) return;
    if (submitPlan(planFill(shownRows(), source, target, priorities), 'filled')) selectRange(target);
  };

  const fillDown = () => {
    if (!range || range.top >= rows.length) return;
    const bottom = Math.min(range.bottom, rows.length - 1);
    if (bottom === range.top) return;
    fillInto({ ...range, bottom: range.top }, { ...range, bottom });
  };

  const finishFill = useEffectEvent(() => {
    if (!fill) return;
    const target = fillTarget(fill.source, fill.to, rows.length - 1);
    setFill(null);
    fillInto(fill.source, target);
  });
  const filling = fill !== null;
  useEffect(() => {
    if (!filling) return undefined;
    const up = () => finishFill();
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, [filling]);

  const deleteLines = (targets: IRequisitionItem[]) => {
    sync.submit(targets.map((line) => ({ kind: 'delete', itemId: line.id, version: line.version ?? 1 })));
    setAnchor(null);
  };

  const applyView = (next: SheetView) => {
    setView(next);
    if (!isViewActive(next)) {
      setArranged(null);
      return;
    }
    const current = sync.rows.map((line) => asShown(line, sync.valueOf));
    setArranged({ order: arrangeView(current, next, priorities), existed: new Set(current.map((line) => line.id)) });
  };
  const viewOrder = useMemo(
    () => (arranged ? arrangeView(sync.rows, view, priorities) : null),
    [arranged, sync.rows, view, priorities],
  );
  const viewStale = arranged !== null && viewOrder !== null && !sameOrder(viewOrder, rows.map((line) => line.id));
  const hiddenCount = sync.rows.length - rows.length;

  const onGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (edit) return; // the editor handles its own keys
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key;
    if (mod && key.toLowerCase() === 'g') {
      event.preventDefault();
      addressRef.current?.focus();
      return;
    }
    if (mod && key.toLowerCase() === 'z') {
      event.preventDefault();
      if (!readOnly) (event.shiftKey ? sync.redo : sync.undo)();
      return;
    }
    if (mod && key.toLowerCase() === 'y') {
      event.preventDefault();
      if (!readOnly) sync.redo();
      return;
    }
    if (mod && key.toLowerCase() === 'd') {
      event.preventDefault();
      if (!readOnly) fillDown();
      return;
    }
    if (mod && key.toLowerCase() === 'a') {
      event.preventDefault();
      if (rows.length === 0) return;
      setAnchor({ itemId: rows[0].id, col: 0 });
      setCursor({ itemId: rows[rows.length - 1].id, col: SHEET_COLUMNS.length - 1 });
      return;
    }
    if (!active) {
      if (key.startsWith('Arrow') || key === 'Enter' || key === 'Tab') {
        event.preventDefault();
        if (rowIds.length) select({ itemId: rowIds[0], col: 0 });
      }
      return;
    }
    const edge = (rowDelta: number, colDelta: number) =>
      moveBy(rowDelta * rowIds.length, colDelta * SHEET_COLUMNS.length, event.shiftKey);
    const handlers: Record<string, () => void> = {
      ArrowUp: () => (mod ? edge(-1, 0) : moveBy(-1, 0, event.shiftKey)),
      ArrowDown: () => (mod ? edge(1, 0) : moveBy(1, 0, event.shiftKey)),
      ArrowLeft: () => (mod ? edge(0, -1) : moveBy(0, -1, event.shiftKey)),
      ArrowRight: () => (mod ? edge(0, 1) : moveBy(0, 1, event.shiftKey)),
      Tab: () => moveBy(0, event.shiftKey ? -1 : 1),
      Home: () => (mod ? select({ itemId: rowIds[0], col: 0 }) : select({ ...active, col: 0 })),
      End: () =>
        mod
          ? select({ itemId: rowIds[rowIds.length - 1], col: SHEET_COLUMNS.length - 1 })
          : select({ ...active, col: SHEET_COLUMNS.length - 1 }),
      Enter: () => startEdit(active),
      F2: () => startEdit(active),
      Delete: clearRange,
      Backspace: clearRange,
      Escape: () => setAnchor(active),
    };
    const handler = handlers[key];
    // Esc on a single cell is left to the drawer (it closes).
    if (handler && !(key === 'Escape' && !multi)) {
      event.preventDefault();
      handler();
      return;
    }
    if (key.length === 1 && !mod && !event.altKey) {
      event.preventDefault();
      startEdit(active, key);
    }
  };

  const onEditorKeyDown = (event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (!edit) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      stopEditing(edit);
      focusGrid();
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      const current = edit;
      if (!commit(current)) return;
      if (current.itemId === NEW_ROW) select({ itemId: NEW_ROW, col: 0 });
      else if (event.key === 'Enter') moveBy(event.shiftKey ? -1 : 1, 0, false, current);
      else moveBy(0, event.shiftKey ? -1 : 1, false, current);
      focusGrid();
    }
  };

  const onCopy = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (edit || !range) return;
    event.preventDefault();
    event.clipboardData.setData('text/plain', rangeToTsv(shownRows(), range, priorities));
  };

  const onPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (edit || readOnly) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    const target = range ?? { top: 0, left: 0, bottom: 0, right: 0 };
    const grid = fillGrid(text, target) ?? parseTsv(text);
    if (!submitPlan(planPaste(shownRows(), target.top, target.left, grid, priorities), 'pasted')) return;
    // Select what was pasted.
    const lastRow = Math.min(target.top + grid.length - 1, rowIds.length - 1);
    const lastCol = Math.min(target.left + Math.max(...grid.map((cells) => cells.length)) - 1, SHEET_COLUMNS.length - 1);
    selectRange({ top: target.top, left: target.left, bottom: lastRow, right: lastCol });
  };

  const jumpTo = (itemId: number, field: SheetField) => {
    const col = SHEET_COLUMNS.findIndex((column) => column.field === field);
    if (indexOf(itemId) < 0) {
      notify.info('That line is hidden by your filter');
      return;
    }
    select({ itemId, col });
    focusGrid();
  };

  const visibleReview = reviewLines(rows.map(line => asShown(line, sync.valueOf)));
  const selectedReview = multi ? reviewLines(selectedLines.map(line => asShown(line, sync.valueOf))) : null;

  const renderEditor = (current: Edit) => {
    const column = SHEET_COLUMNS[current.col];
    const numeric = column.kind === 'int' || column.kind === 'money';
    const common = {
      autoFocus: true,
      className: `${styles.editor} ${numeric ? styles.num : ''}`,
      'aria-label': `${column.label}${current.itemId === NEW_ROW ? ' of a new line' : ''}`,
      'aria-invalid': Boolean(current.error),
      onKeyDown: onEditorKeyDown,
      onBlur: () => {
        if (openEdit.current !== current) return; // already saved or cancelled by a key
        if (commit(current)) return;
        // Preserve the attempted value even when focus moves into another tab or the toolbar.
        setUnfinished(openEdit.current ?? current);
        stopEditing(null);
      },
    };
    if (column.kind === 'priority') {
      return (
        <select
          {...common}
          value={current.text}
          onChange={(event) => {
            commit({ ...current, text: event.target.value });
            focusGrid();
          }}
        >
          <option value="">—</option>
          {priorities.map((priority) => (
            <option key={priority.id} value={priority.name}>
              {priority.name}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        {...common}
        value={current.text}
        inputMode={column.kind === 'int' ? 'numeric' : column.kind === 'money' ? 'decimal' : undefined}
        maxLength={column.maxLength}
        list={column.field === 'unit' ? `units-${requisitionId}` : undefined}
        onChange={(event) => setEdit({ ...current, text: event.target.value, error: undefined })}
      />
    );
  };

  const renderCell = (line: IRequisitionItem | null, rowId: number, rowIndex: number, colIndex: number) => {
    const column = SHEET_COLUMNS[colIndex];
    const isCursor = active?.itemId === rowId && active.col === colIndex;
    const isEditing = edit?.itemId === rowId && edit.col === colIndex;
    const key = cellKey(rowId, column.field);
    const remote = line ? remoteByCell.get(key) : undefined;
    const typingRemote = remote?.find((entry) => entry.is_typing);
    const conflict = line ? conflictByCell.get(key) : undefined;
    const state = line ? sync.stateOf(line, column.field) : undefined;
    const numeric = column.kind === 'int' || column.kind === 'money';
    const value = line ? sync.valueOf(line, column.field) : null;
    const unpriced = column.field === 'unit_price' && Number(value) === 0;
    const text = line && !unpriced ? displayValue(column.field, value, priorities) : '';
    const selected = range !== null && multi && inRange(range, rowIndex, colIndex);
    const inFill = fillRange !== null && fill !== null && inRange(fillRange, rowIndex, colIndex) && !inRange(fill.source, rowIndex, colIndex);
    const isFillCorner = canFill && !fill && range !== null && rowIndex === Math.min(range.bottom, rows.length - 1) && colIndex === range.right;
    const classes = [
      styles.cell,
      numeric ? styles.num : '',
      readOnly ? styles.readonlyCell : '',
      selected ? styles.selected : '',
      inFill ? styles.fillPreview : '',
      isCursor ? styles.active : '',
      state === 'saving' ? styles.pending : '',
      state === 'failed' ? styles.failedCell : '',
      conflict ? styles.conflict : '',
      remote && !isCursor ? (typingRemote ? styles.remoteTyping : styles.remote) : '',
      isEditing && edit?.error ? styles.invalid : '',
    ];
    const remoteColor = remote ? userColor((typingRemote ?? remote[0]).user.id) : undefined;
    let content: React.ReactNode = text || (
      line ? (
        <span className={styles.empty}>{unpriced ? 'To be quoted' : ''}</span>
      ) : colIndex === 0 && !readOnly ? (
        <span className={styles.placeholder}>Type to add a line…</span>
      ) : null
    );
    if (isEditing && edit) {
      const warning = edit.error ?? (typingRemote ? `${typingRemote.user.name} is also typing here` : '');
      content = (
        <Tooltip open={Boolean(warning)} title={warning}>
          {renderEditor(edit)}
        </Tooltip>
      );
    }
    const cell = (
      <td
        key={column.field}
        role="gridcell"
        aria-selected={isCursor || selected}
        aria-readonly={readOnly || undefined}
        aria-invalid={conflict || state === 'failed' ? true : undefined}
        data-row={rowId}
        data-col={colIndex}
        className={classes.filter(Boolean).join(' ')}
        style={remoteColor ? ({ '--remote-color': remoteColor } as React.CSSProperties) : undefined}
        onMouseDown={(event) => {
          if (isEditing || event.button !== 0) return;
          hoverRef.current?.hide();
          // An open editor elsewhere saves on its own blur.
          select({ itemId: rowId, col: colIndex }, event.shiftKey);
          setDragging(true);
        }}
        onMouseEnter={(event) => {
          if (fill) setFill({ ...fill, to: { row: rowIndex, col: colIndex } });
          else if (dragging && !edit) select({ itemId: rowId, col: colIndex }, true);
          else if (line && !isEditing && history.has(key)) hoverRef.current?.show(event.currentTarget, key);
        }}
        onMouseLeave={() => hoverRef.current?.hide()}
        onDoubleClick={() => startEdit({ itemId: rowId, col: colIndex })}
      >
        {content}
        {remote && !isEditing && (
          <i className={`${styles.remoteTag} ${typingRemote ? '' : styles.remoteTagQuiet}`}>
            {numeric ? initials((typingRemote ?? remote[0]).user.name) : firstName((typingRemote ?? remote[0]).user.name)}
            {typingRemote ? ' ✎' : ''}
          </i>
        )}
        {isFillCorner && range && (
          <span
            className={styles.fillHandle}
            role="presentation"
            title="Drag to fill · double-click to fill down"
            onMouseDown={(event) => {
              event.stopPropagation();
              event.preventDefault();
              hoverRef.current?.hide();
              setFill({ source: range, to: { row: rowIndex, col: colIndex } });
            }}
            onDoubleClick={(event) => {
              event.stopPropagation();
              fillInto(range, rows.length - 1 > range.bottom ? { ...range, bottom: rows.length - 1 } : null);
            }}
          />
        )}
      </td>
    );
    if (!conflict) return cell;
    return (
      <Popover
        key={column.field}
        open={isCursor && !edit}
        placement="bottom"
        title="Changed by someone else"
        content={
          <div className={styles.conflictPop}>
            <p>This cell was saved by someone else after you started. Nothing was overwritten.</p>
            <dl>
              <dt>Saved</dt>
              <dd>{displayValue(column.field, conflict.saved, priorities) || '—'}</dd>
              <dt>Yours</dt>
              <dd>{displayValue(column.field, conflict.mine, priorities) || '—'}</dd>
            </dl>
            <Button size="small" onClick={() => sync.resolveConflict(conflict, false)} style={{ marginRight: 8 }}>
              Keep saved
            </Button>
            <Button size="small" type="primary" onClick={() => sync.resolveConflict(conflict, true)}>
              Use mine
            </Button>
          </div>
        }
      >
        {cell}
      </Popover>
    );
  };

  // The formula bar: where the cursor is, its full value and who changed it last.
  const activeLine = active && active.itemId !== NEW_ROW ? byId.get(active.itemId) : undefined;
  const activeColumn = active ? SHEET_COLUMNS[active.col] : undefined;
  const activeHistory = activeLine && activeColumn ? history.get(cellKey(activeLine.id, activeColumn.field)) : undefined;
  const activeText =
    activeLine && activeColumn ? displayValue(activeColumn.field, sync.valueOf(activeLine, activeColumn.field), priorities) : '';

  const { status } = sync;
  const warning = unfinished ? 'Resume or discard the unfinished cell first.'
    : syncWarning(status, sync.conflicts.length, Boolean(edit));
  useEffect(() => {
    if (!unfinished && !edit && !sync.conflicts.length) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unfinished, edit, sync.conflicts.length]);
  React.useLayoutEffect(() => {
    onWarning(warning);
    return () => onWarning('');
  }, [onWarning, warning]);
  const statusView = status.offline
    ? { icon: <DisconnectOutlined />, text: 'Offline — changes are kept and sent when you reconnect', tone: styles.statusWarn }
    : status.failed
      ? { icon: <ExclamationCircleFilled />, text: `${status.failed} change${status.failed === 1 ? '' : 's'} not saved`, tone: styles.statusError }
      : status.saving
        ? { icon: <LoadingOutlined />, text: 'Saving…', tone: '' }
        : !warning && status.lastSavedAt
          ? { icon: <CheckCircleFilled />, text: `All changes saved · ${timeAgo(status.lastSavedAt)}`, tone: styles.statusOk }
          : null;

  const downloadTemplate = () => {
    const cells = selectedLines.map(line => SHEET_COLUMNS.map(({ field }) => editValue(field, cellValue(line, field), priorities)));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'requisition-lines-v1', currency, cells })], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'requisition-lines.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const readTemplate = async (file: File) => {
    try {
      if (file.size > 12_000_000) throw Error();
      const data = JSON.parse(await file.text());
      if (data.format !== 'requisition-lines-v1' || data.currency !== currency ||
          !Array.isArray(data.cells) || !data.cells.length || data.cells.length > 500 ||
          !data.cells.every((row: unknown) => Array.isArray(row) && row.length === SHEET_COLUMNS.length &&
            row.every(cell => typeof cell === 'string'))) throw Error();
      const plan = planPaste([], 0, 0, data.cells, priorities);
      if (plan.creates.length !== data.cells.length || plan.errors.length) throw Error();
      setTemplate(data.cells);
    } catch {
      notify.warning('Choose a valid line template in ' + currency + ' with matching priorities.');
    }
  };

  const avatar = (user: IUserRef) => (
    <span key={user.id} aria-hidden="true" className={styles.avatar}
      style={{ '--remote-color': userColor(user.id) } as React.CSSProperties}>
      {initials(user.name)}
    </span>
  );
  const person = (user: IUserRef) => {
    const where = remoteEditing.find(entry => entry.user.id === user.id);
    const row = where ? indexOf(where.item_id) : -1;
    const col = SHEET_COLUMNS.findIndex(column => column.field === where?.field);
    const visible = row >= 0 && col >= 0;
    const activity = !where ? 'Viewing' : !visible ? 'Outside view'
      : `${where.is_typing ? 'Editing' : 'Selected'} ${columnLetter(col)}${row + 1}`;
    const label = `${user.name} · ${activity}`;
    return (
      <button key={user.id} type="button" className={styles.person} disabled={!visible}
        title={visible ? `${label} · Go to cell` : label} aria-label={label}
        onClick={() => {
          if (where && visible) {
            setRosterOpen(false);
            jumpTo(where.item_id, where.field);
          }
        }}>
        {avatar(user)}
        <span className={styles.personName}>{user.name}</span>
        <span className={styles.activity}>{activity}</span>
      </button>
    );
  };

  return (
    <div className={`${styles.sheet} ${expanded ? styles.expanded : ''}`}>
      <div className={styles.bar}>
        <div className={styles.tools}>
          {!readOnly && (
            <>
              <Tooltip title={`Undo (${MOD}+Z)`}>
                <Button size="small" icon={<UndoOutlined />} aria-label="Undo" disabled={!sync.canUndo} onClick={() => sync.undo()} />
              </Tooltip>
              <Tooltip title={`Redo (${MOD}+Y)`}>
                <Button size="small" icon={<RedoOutlined />} aria-label="Redo" disabled={!sync.canRedo} onClick={() => sync.redo()} />
              </Tooltip>
              <span className={styles.toolDivider} />
              <Popconfirm
                title={`Delete ${selectedLines.length === 1 ? 'this line' : `${selectedLines.length} lines`}?`}
                description="You can undo this."
                okText="Delete"
                okButtonProps={{ danger: true }}
                disabled={selectedLines.length === 0}
                onConfirm={() => deleteLines(selectedLines)}
              >
                <Button size="small" danger icon={<DeleteOutlined />} disabled={selectedLines.length === 0}>
                  {selectedLines.length > 1 ? `Delete ${selectedLines.length} lines` : 'Delete line'}
                </Button>
              </Popconfirm>
            </>
          )}
          {!readOnly && (
            <Popover trigger="click" title="Reusable lines" content={
              <div className={styles.columnMenu}>
                <Button disabled={!selectedLines.length || Boolean(warning)} onClick={downloadTemplate}>Save selected lines</Button>
                <small>Files include prices, purposes and notes. Keep them private.</small>
                <label>Append from template
                  <input type="file" accept=".json" disabled={Boolean(warning)} style={{ width: '100%' }}
                    onChange={event => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) void readTemplate(file);
                    }} />
                </label>
              </div>
            }><Button size="small">Templates</Button></Popover>
          )}
          <Button size="small" disabled={!activeLine || multi || Boolean(warning)} onClick={() => setHistoryOpen(true)}>Line history</Button>
          <Button size="small" onClick={onExpand} aria-pressed={expanded}>{expanded ? 'Exit full screen' : 'Full screen'}</Button>
          {isViewActive(view) && (
            <span className={styles.viewChip}>
              {view.sort && `Sorted by ${SHEET_COLUMNS.find((column) => column.field === view.sort?.field)?.label}`}
              {view.sort && activeFilters(view).length > 0 && ' · '}
              {activeFilters(view).length > 0 && `${activeFilters(view).length} filter${activeFilters(view).length === 1 ? '' : 's'}`}
              {viewStale && (
                <Button size="small" type="link" onClick={() => applyView(view)}>
                  Re-apply
                </Button>
              )}
              <Button size="small" type="text" icon={<CloseOutlined />} aria-label="Clear sort and filters" onClick={() => applyView(EMPTY_VIEW)} />
            </span>
          )}
          {readOnly && <span className={styles.readOnlyNote}>Read only — changes by others appear as they save them</span>}
        </div>
        <div className={`${styles.tools} ${styles.rightTools}`}>
          {!readOnly && statusView && (
            <span className={`${styles.status} ${statusView.tone}`} role="status" aria-live="polite">
              {statusView.icon}
              {statusView.text}
              {status.failed > 0 && !status.offline && (
                <>
                  <Button size="small" type="link" onClick={sync.retryFailed}>Retry</Button>
                  <Button size="small" type="link" danger onClick={sync.discardFailed}>Discard</Button>
                </>
              )}
            </span>
          )}
          {others.length > 1 && (
            <Popover trigger="click" placement="bottomRight" open={rosterOpen} onOpenChange={setRosterOpen}
              title="Also here" content={<div className={styles.roster}>{others.map(person)}</div>}>
              <button type="button" className={styles.groupButton} aria-label={`Show all ${others.length} collaborators`}>
                {others.slice(0, 3).map(avatar)}
                {others.length > 3 && <span>+{others.length - 3}</span>}
              </button>
            </Popover>
          )}
          {others.length === 1 && person(others[0])}
          <span className={`${styles.live} ${connected ? styles.liveOn : ''}`} role="status">
            {connected ? 'Live' : 'Reconnecting…'}
          </span>
          <span className={styles.toolDivider} />
          <Popover
            trigger="click"
            placement="bottomRight"
            title="Keyboard shortcuts"
            content={
              <table className={styles.shortcuts}>
                <tbody>
                  {SHORTCUTS.map(([keys, what]) => (
                    <tr key={keys}>
                      <th scope="row">{keys}</th>
                      <td>{what}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            }
          >
            <Button className={styles.help} type="text" title="Keyboard shortcuts" icon={<QuestionCircleOutlined />} aria-label="Keyboard shortcuts" />
          </Popover>
        </div>
      </div>
      {unfinished && (
        <div className={styles.conflictBar} role="alert">
          <span style={{ overflowWrap: 'anywhere' }}>
            {SHEET_COLUMNS[unfinished.col].label} · {unfinished.error || 'Invalid value'} · “{unfinished.text}”
          </span>
          <Button size="small" disabled={readOnly || !rowIds.includes(unfinished.itemId)} onClick={() => {
            select(unfinished);
            setEdit(unfinished);
            report(unfinished, true);
            setUnfinished(null);
          }}>Resume</Button>
          <Button size="small" onClick={() => setUnfinished(null)}>Discard edit</Button>
        </div>
      )}
      {sync.conflicts.length > 0 && (
        <div className={styles.conflictBar} role="alert">
          <ExclamationCircleFilled />
          {sync.conflicts.length === 1 ? 'A cell needs' : `${sync.conflicts.length} cells need`} your decision: someone
          else saved it while you were editing.
          <Button size="small" type="link" onClick={() => jumpTo((sync.conflicts[0] as CellConflict).itemId, sync.conflicts[0].field)}>
            Review
          </Button>
        </div>
      )}
      <div className={styles.formulaBar} aria-live="off">
        <input ref={addressRef} className={styles.cellName} aria-label="Go to cell or range"
          title={`Go to B4 or B2:D8 (${MOD}+G)`} placeholder="Go to…"
          value={address ?? (range ? rangeAddress(range) : '')}
          onFocus={event => event.currentTarget.select()}
          onChange={event => setAddress(event.target.value)}
          onBlur={() => setAddress(null)}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              focusGrid();
            } else if (event.key === 'Enter') {
              event.preventDefault();
              const target = parseAddress(event.currentTarget.value, rowIds.length);
              if (!target) {
                notify.info('Enter a visible cell or range, such as A1 or A1:B2');
                event.currentTarget.select();
                return;
              }
              selectRange(target);
              focusGrid();
            }
          }} />
        <span className={styles.formulaValue} title={edit?.text ?? activeText}>
          {multi && range ? `${range.bottom - range.top + 1} × ${range.right - range.left + 1} cells` : activeColumn
            ? <><strong>{activeColumn.label} </strong>{edit?.text ?? activeText}</> : 'Select a cell or enter an address'}
        </span>
        <span className={styles.formulaMeta}>
          {!multi && activeHistory ? describeChange(activeHistory, currentUserId) : ''}
        </span>
      </div>
      <div
        ref={scrollerRef}
        className={`${styles.scroller} ${dragging || fill ? styles.noSelect : ''}`}
        tabIndex={0}
        role="grid"
        aria-label="Requisition lines"
        aria-rowcount={rowIds.length + 1}
        aria-colcount={SHEET_COLUMNS.length + 2}
        aria-multiselectable
        aria-busy={loading}
        onKeyDown={onGridKeyDown}
        onCopy={onCopy}
        onPaste={onPaste}
        onScroll={() => hoverRef.current?.hide()}
      >
        <table className={styles.grid}>
          <colgroup>
            <col style={{ width: 44 }} />
            {SHEET_COLUMNS.map((column) => (
              <col key={column.field} style={{ width: column.width }} />
            ))}
            <col style={{ width: 112 }} />
          </colgroup>
          <thead>
            <tr role="row">
              <th className={styles.rowHead} role="columnheader" aria-label="Line number">#</th>
              {SHEET_COLUMNS.map((column, col) => {
                const numeric = column.kind === 'int' || column.kind === 'money';
                const label = column.field === 'unit_price' ? `${column.label} (${currency})` : column.label;
                return (
                  <th key={column.field} role="columnheader" className={`${numeric ? styles.num : ''} ${range && col >= range.left && col <= range.right ? styles.colSelected : ''}`}>
                    <span className={styles.letter}>{columnLetter(col)}</span>
                    <span className={styles.headCell}>
                      <span className={styles.headLabel}>
                        {label}
                        {column.required && !readOnly && <span className={styles.required} aria-label="required"> *</span>}
                      </span>
                      <SheetColumnMenu field={column.field} label={column.label} numeric={numeric} view={view} onChange={applyView} />
                    </span>
                  </th>
                );
              })}
              <th role="columnheader" className={styles.num}>Line total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((line, index) => {
              const changedByName = changedBy.get(line.id);
              const lineTotal = Number(sync.valueOf(line, 'quantity')) * Number(sync.valueOf(line, 'unit_price'));
              const rowSelected = range !== null && index >= range.top && index <= range.bottom;
              return (
                <tr key={line.id} role="row" aria-rowindex={index + 2} className={changedByName ? styles.flash : undefined}>
                  <th
                    className={`${styles.rowHead} ${rowSelected ? styles.rowHeadSelected : ''}`}
                    scope="row"
                    onMouseDown={(event) => {
                      // Clicking a line number selects the whole line (Shift extends).
                      if (!event.shiftKey) setAnchor({ itemId: line.id, col: 0 });
                      setCursor({ itemId: line.id, col: SHEET_COLUMNS.length - 1 });
                      report({ itemId: line.id, col: 0 }, false);
                    }}
                  >
                    {changedByName ? <Tooltip title={`Updated by ${changedByName}`}>{index + 1}</Tooltip> : index + 1}
                  </th>
                  {SHEET_COLUMNS.map((_, colIndex) => renderCell(line, line.id, index, colIndex))}
                  <td className={`${styles.num} ${styles.totalCell}`}>{lineTotal > 0 ? fmt(lineTotal) : '—'}</td>
                </tr>
              );
            })}
            {!readOnly && (
              <tr role="row" className={styles.newRow}>
                <th className={styles.rowHead} scope="row">+</th>
                {SHEET_COLUMNS.map((_, colIndex) => renderCell(null, NEW_ROW, rows.length, colIndex))}
                <td />
              </tr>
            )}
            {readOnly && rows.length === 0 && (
              <tr>
                <td colSpan={SHEET_COLUMNS.length + 2} className={styles.emptyState}>
                  {hiddenCount ? 'No line matches your filter.' : 'No lines yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className={styles.summary}>
        <span>{rows.length} line{rows.length === 1 ? '' : 's'}{hiddenCount > 0 && ` · ${hiddenCount} hidden`}</span>
        {selectedReview && <span>{selectedLines.length} selected lines · {currency} {money(selectedReview.cents)}</span>}
        <span>{hiddenCount ? 'Visible total' : 'Total'} <strong>{currency} {money(visibleReview.cents)}</strong></span>
      </div>
      {template && !readOnly && (
        <Modal open title={`Append ${template.length} lines · ${currency}`} onCancel={() => setTemplate(null)}
          okText="Append lines" okButtonProps={{ disabled: Boolean(warning) || sync.rows.length + template.length > 500 }}
          onOk={() => {
            const plan = planPaste([], 0, 0, template, priorities);
            if (plan.creates.length !== template.length || plan.errors.length) return;
            if (submitPlan(plan, 'added')) setTemplate(null);
          }}>
          {sync.rows.length + template.length > 500 && <p>The requisition would exceed 500 lines.</p>}
          <ol style={{ maxHeight: 300, overflow: 'auto' }}>{template.map((row, index) =>
            <li key={index}>{row[0]} · {row[1]} {row[2]} × {row[3]} · {row[4]}</li>)}</ol>
        </Modal>
      )}
      {historyOpen && activeLine && (
        <LineHistory id={requisitionId} line={activeLine} currency={currency} priorities={priorities}
          onClose={() => setHistoryOpen(false)}
          onRestore={readOnly || warning ? undefined : (field, value) => {
            sync.submit([{ kind: 'update', itemId: activeLine.id, patch: { [field]: value },
              expected: { [field]: cellValue(activeLine, field) } }]);
            setHistoryOpen(false);
          }} />
      )}
      <CellHoverCard ref={hoverRef} history={history} currentUserId={currentUserId} />
      <div className={styles.srOnly} aria-live="polite">
        {announcement}
      </div>
      <datalist id={`units-${requisitionId}`}>
        {UNIT_SUGGESTIONS.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>
    </div>
  );
};
