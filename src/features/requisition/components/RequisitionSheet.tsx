import React, { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Popconfirm, Popover, Tooltip } from '@/components/ui/controls';
import { UserAvatar } from '@/shared/components/UserAvatar';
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
  UploadOutlined,
} from '@/shared/icons';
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
  columnOf,
  describeChange,
  displayValue,
  editValue,
  fillGrid,
  fillTarget,
  inRange,
  isNewLineReady,
  isViewActive,
  isViewFiltered,
  linesWithout,
  parseCell,
  parseTsv,
  planClear,
  planFill,
  planFillEmpty,
  planPaste,
  rangeOf,
  rangeToTsv,
  rowsInView,
  sameValue,
  setNewLineCell,
  userColor,
  type CellRange,
  type CellValue,
  type NewLine,
  type PastePlan,
  type PasteUpdate,
  type SheetView,
  LINE_LIMIT_WARNING,
  MAX_REQUISITION_LINES,
} from '../sheet';
import type { CellConflict, LinePatch, SheetChange } from '../sheetSync';
import { useSheetSync } from '../hooks/useSheetSync';
import type { EditingCell, RemoteChange } from '../hooks/useRequisitionLive';
import { SheetColumnMenu } from './SheetColumnMenu';
import { FillEmptyForm } from './FillEmptyForm';
import { ImportLinesModal } from './ImportLinesModal';
import { findHeader } from '../lineImport';
import { rowWindow, windowParts, type RowWindow } from '../sheetWindow';
import { countLabel } from '@/shared/utils/countLabel';
import { CellHoverCard, type CellHoverCardHandle } from './CellHoverCard';
import { formatAmount } from '@/shared/currency';

const NEW_ROW = -1;
const EMPTY_LINE: NewLine = {};
const ROW_HEIGHT = 32;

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
  ['Esc', 'Cancel the edit'],
  ['Tab · Shift+Tab', 'Next / previous cell'],
  ['Enter in the last row', 'Add the new line'],
  ['Shift+arrows · drag', 'Select a range'],
  [`${MOD}+arrows`, 'Jump to the edge'],
  [`${MOD}+A`, 'Select all lines'],
  ['Delete', 'Clear optional cells'],
  [`${MOD}+C · ${MOD}+V`, 'Copy and paste (works with Excel)'],
  [`${MOD}+D`, 'Fill down from the top of the selection'],
  [`${MOD}+Z · ${MOD}+Y`, 'Undo · redo your changes'],
  ['Drag the corner square', 'Fill (double-click: down to the last line)'],
];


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
  /** Fill the height of a full-screen editor instead of capping the grid's height. */
  fullHeight?: boolean;
  /** Raised each time the lines without a purpose are asked for from outside the sheet. */
  showMissingRequest?: number;
  /** A batch of changes was saved. */
  onSaved?: () => void;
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
  fullHeight = false,
  showMissingRequest = 0,
  onSaved,
}) => {
  const sync = useSheetSync({
    requisitionId,
    currency,
    lines,
    enabled: !readOnly,
    ready,
    storageKey: currentUserId ? `lm:sheet-queue:${requisitionId}:${currentUserId}` : null,
    onSaved,
  });
  const [view, setView] = useState<SheetView>(EMPTY_VIEW);
  // The order the view produced when it was applied (kept until applied again, as in Excel).
  const [arranged, setArranged] = useState<{ order: number[]; existed: ReadonlySet<number> } | null>(null);
  const rows = useMemo(() => rowsInView(sync.rows, arranged?.order ?? null, arranged?.existed ?? null), [sync.rows, arranged]);
  const [cursor, setCursor] = useState<Pos | null>(null);
  const [anchor, setAnchor] = useState<Pos | null>(null);
  const [edit, setEditState] = useState<Edit | null>(null);
  const [dragging, setDragging] = useState(false);
  // The last row: cells typed so far. It becomes a line on Enter, after its last cell, or when the person leaves it.
  const newLineRef = useRef<NewLine>(EMPTY_LINE);
  const [newLine, setNewLineState] = useState<NewLine>(EMPTY_LINE);
  const setNewLine = (next: NewLine) => {
    newLineRef.current = next;
    setNewLineState(next);
  };
  const [importing, setImporting] = useState<{ grid: string[][]; startCol: number } | null>(null);
  const [searchText, setSearchText] = useState('');
  const [rowSpan, setRowSpan] = useState<RowWindow>({ start: 0, end: 0 });
  const [rowHeight, setRowHeight] = useState(ROW_HEIGHT);
  const [fill, setFill] = useState<{ source: CellRange; to: { row: number; col: number } } | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<CellHoverCardHandle>(null);
  // The edit currently open, read by event handlers (a blur after Enter must not save twice).
  const openEdit = useRef<Edit | null>(null);
  const newRowHasCursor = useRef(false);
  const setEdit = (next: Edit | null) => {
    openEdit.current = next;
    setEditState(next);
  };

  const atLineLimit = sync.rows.length >= MAX_REQUISITION_LINES;
  const hasNewRow = !readOnly && !atLineLimit;
  const rowIds = useMemo(() => [...rows.map((line) => line.id), ...(hasNewRow ? [NEW_ROW] : [])], [rows, hasNewRow]);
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
    for (const change of changes) if (change.itemId !== null) map.set(change.itemId, change.actor?.display_name ?? 'someone');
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

  // Long sheets render only the rows around the scroll position.
  const measure = useEffectEvent(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const height = scroller.querySelector('tbody tr[aria-rowindex]')?.getBoundingClientRect().height || rowHeight;
    if (height !== rowHeight) setRowHeight(height);
    const next = rowWindow(scroller.scrollTop, scroller.clientHeight, height, rows.length);
    setRowSpan((previous) => (previous.start === next.start && previous.end === next.end ? previous : next));
  });
  useLayoutEffect(() => measure(), [rows.length]);
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;
    const observer = new ResizeObserver(() => measure());
    observer.observe(scroller);
    const onScroll = () => measure();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', onScroll);
    };
  }, []);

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

  /** Saves the new line when it has an item name. Returns false when there is nothing to save yet. */
  const addNewLine = () => {
    const line = newLineRef.current;
    if (!isNewLineReady(line)) return false;
    setNewLine(EMPTY_LINE);
    sync.submit([{ kind: 'create', patch: line }]);
    return true;
  };

  const select = (pos: Pos, extend = false) => {
    // With an open editor the new line is saved after its last cell is read (on blur).
    if (pos.itemId !== NEW_ROW && !openEdit.current) addNewLine();
    newRowHasCursor.current = pos.itemId === NEW_ROW;
    setCursor(pos);
    if (!extend) setAnchor(pos);
    report(pos, false);
  };

  const selectRange = (target: CellRange) => {
    setAnchor({ itemId: rowIds[target.top], col: target.left });
    setCursor({ itemId: rowIds[target.bottom], col: target.right });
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
    const field = SHEET_COLUMNS[pos.col].field;
    const line = pos.itemId === NEW_ROW ? null : byId.get(pos.itemId);
    if (pos.itemId !== NEW_ROW && !line) return;
    if (line && conflictByCell.has(cellKey(line.id, field))) return; // decide the conflict first
    hoverRef.current?.hide();
    const expected = line ? sync.valueOf(line, field) : (newLineRef.current[field] ?? null);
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
      const result = setNewLineCell(newLineRef.current, field, current.text, priorities);
      if (!result.ok) {
        setEdit({ ...current, error: result.error });
        return false;
      }
      stopEditing(current);
      setNewLine(result.line);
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

  /** Queues a paste or fill and says which cells were left out. */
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
    if (plan.errors.length) {
      const named = plan.errors.slice(0, 3).map(({ row, field, error }) => `line ${row + 1}, ${columnOf(field).label}: ${error.toLowerCase()}`);
      const more = plan.errors.length - named.length;
      notify.warning(`${countLabel(plan.errors.length, 'cell')} not ${what}`, {
        description: `${named.join('; ')}${more ? `; and ${more} more` : ''}. The cells keep their old value.`,
      });
    }
    return true;
  };

  const clearRange = () => {
    if (!range || readOnly) return;
    if (active?.itemId === NEW_ROW && !multi) {
      const result = setNewLineCell(newLineRef.current, SHEET_COLUMNS[active.col].field, '', priorities);
      if (result.ok) setNewLine(result.line);
      return;
    }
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
  // Another set or order of lines starts at its first one.
  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [view]);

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
  const search = (text: string) => {
    setSearchText(text);
    if (text.trim() !== (view.search ?? '').trim()) applyView({ ...view, search: text });
  };
  const clearView = () => {
    setSearchText('');
    applyView(EMPTY_VIEW);
  };
  const showMissing = () => {
    setSearchText('');
    applyView({ ...EMPTY_VIEW, missing: 'purpose' });
  };
  const [handledRequest, setHandledRequest] = useState(0);
  if (ready && showMissingRequest !== handledRequest) {
    setHandledRequest(showMissingRequest);
    showMissing();
  }
  const shown = shownRows();
  const withoutPurpose = readOnly ? [] : linesWithout(sync.rows.map((line) => asShown(line, sync.valueOf)), 'purpose');
  /** Fills a column's empty cells; returns the problem when the value does not fit the column. */
  const fillEmpty = (targets: IRequisitionItem[], field: SheetField, text: string): string | null => {
    const plan = planFillEmpty(targets, field, text, priorities);
    if (!plan.ok) return plan.error;
    sync.submit(toEdits(plan.updates));
    return null;
  };
  const viewOrder = useMemo(
    () => (arranged ? arrangeView(sync.rows, view, priorities) : null),
    [arranged, sync.rows, view, priorities],
  );
  const viewStale = arranged !== null && viewOrder !== null && !sameOrder(viewOrder, rows.map((line) => line.id));
  const hiddenCount = sync.rows.length - rows.length;

  const onGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    // The editor handles its own keys, and so do the column menus and buttons inside the grid.
    if (edit || event.target !== scrollerRef.current) return;
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key;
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
    const hasTypedLine = active.itemId === NEW_ROW && Object.keys(newLineRef.current).length > 0;
    const handlers: Record<string, () => void> = {
      ArrowUp: () => (mod ? edge(-1, 0) : moveBy(-1, 0, event.shiftKey)),
      ArrowDown: () => (mod ? edge(1, 0) : moveBy(1, 0, event.shiftKey)),
      ArrowLeft: () => (mod ? edge(0, -1) : moveBy(0, -1, event.shiftKey)),
      ArrowRight: () => (mod ? edge(0, 1) : moveBy(0, 1, event.shiftKey)),
      Tab: () =>
        active.itemId === NEW_ROW && !event.shiftKey && active.col === SHEET_COLUMNS.length - 1
          ? finishNewLine()
          : moveBy(0, event.shiftKey ? -1 : 1),
      Home: () => (mod ? select({ itemId: rowIds[0], col: 0 }) : select({ ...active, col: 0 })),
      End: () =>
        mod
          ? select({ itemId: rowIds[rowIds.length - 1], col: SHEET_COLUMNS.length - 1 })
          : select({ ...active, col: SHEET_COLUMNS.length - 1 }),
      Enter: () => startEdit(active),
      F2: () => startEdit(active),
      Delete: clearRange,
      Backspace: clearRange,
      Escape: () => (hasTypedLine ? setNewLine(EMPTY_LINE) : setAnchor(active)),
    };
    const handler = handlers[key];
    // Esc clears a line that is not added yet; on a single cell it is left to the drawer (it closes).
    if (handler && !(key === 'Escape' && !multi && !hasTypedLine)) {
      event.preventDefault();
      handler();
      return;
    }
    if (key.length === 1 && !mod && !event.altKey) {
      event.preventDefault();
      startEdit(active, key);
    }
  };

  /** Enter in the new line: add it and start the next one, or point at the item name it still needs. */
  const finishNewLine = () => {
    const started = Object.keys(newLineRef.current).length > 0;
    const added = addNewLine();
    select({ itemId: NEW_ROW, col: 0 });
    if (started && !added) notify.info('Type an item name to add this line');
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
      if (current.itemId === NEW_ROW && event.key === 'Enter') finishNewLine();
      else if (current.itemId === NEW_ROW && !event.shiftKey && current.col === SHEET_COLUMNS.length - 1) finishNewLine();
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
    // The column menus sit inside the grid for React, but handle their own paste.
    if (edit || readOnly || !scrollerRef.current?.contains(event.target as Node)) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    const target = range ?? { top: 0, left: 0, bottom: 0, right: 0 };
    const filled = fillGrid(text, target);
    const grid = filled ?? parseTsv(text);
    const plan = planPaste(shownRows(), target.top, target.left, grid, priorities);
    // A table with titles, or new rows that need a correction, is checked first instead of losing rows.
    if (!filled && !atLineLimit && (findHeader(grid) || plan.rejected.length > 0)) {
      const newRows = findHeader(grid) ? grid : grid.slice(Math.max(0, rows.length - target.top));
      if (newRows !== grid && plan.updates.length) submitPlan({ ...plan, creates: [], errors: plan.errors.filter((error) => error.row < rows.length) }, 'pasted');
      setImporting({ grid: newRows, startCol: target.left });
      return;
    }
    if (!submitPlan(plan, 'pasted')) return;
    // Select what was pasted.
    const lastRow = Math.min(target.top + grid.length - 1, rowIds.length - 1);
    const lastCol = Math.min(target.left + Math.max(...grid.map((cells) => cells.length)) - 1, SHEET_COLUMNS.length - 1);
    selectRange({ top: target.top, left: target.left, bottom: lastRow, right: lastCol });
  };

  const jumpTo = (itemId: number, field: SheetField) => {
    const col = SHEET_COLUMNS.findIndex((column) => column.field === field);
    if (indexOf(itemId) < 0) {
      notify.info('That line is hidden by your search or filter');
      return;
    }
    select({ itemId, col });
    focusGrid();
  };

  const total = rows.reduce((sum, line) => sum + Number(sync.valueOf(line, 'quantity')) * Number(sync.valueOf(line, 'unit_price')), 0);

  const renderEditor = (current: Edit) => {
    const column = SHEET_COLUMNS[current.col];
    const numeric = column.kind === 'int' || column.kind === 'money';
    const common = {
      autoFocus: true,
      'data-keeps-escape': true,
      className: `${styles.editor} ${numeric ? styles.num : ''}`,
      'aria-label': `${column.label}${current.itemId === NEW_ROW ? ' of a new line' : ''}`,
      'aria-invalid': Boolean(current.error),
      onKeyDown: onEditorKeyDown,
      onBlur: () => {
        if (openEdit.current !== current) return; // already saved or cancelled by a key
        if (commit(current)) {
          // Clicking another cell of the new line keeps it open; clicking anywhere else adds it.
          if (current.itemId === NEW_ROW && !newRowHasCursor.current) addNewLine();
          return;
        }
        // Leaving an invalid cell drops the edit rather than trapping the person.
        notify.warning(`${column.label} not saved`, { description: current.error ?? 'The value is not valid.' });
        stopEditing(current);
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
    const value = line ? sync.valueOf(line, column.field) : (newLine[column.field] ?? null);
    const unpriced = line !== null && column.field === 'unit_price' && Number(value) === 0;
    const text = !unpriced ? displayValue(column.field, value, priorities, currency) : '';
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
      const warning = edit.error ?? (typingRemote ? `${typingRemote.user.display_name} is also typing here` : '');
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
          // Left to the browser, the focus would be lost with the editor that closes.
          if (openEdit.current) focusGrid();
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
            {remote.map((entry) => firstName(entry.user.display_name)).join(', ')}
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
              <dd>{displayValue(column.field, conflict.saved, priorities, currency) || '—'}</dd>
              <dt>Yours</dt>
              <dd>{displayValue(column.field, conflict.mine, priorities, currency) || '—'}</dd>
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

  // Rows that stay in the page however far the sheet is scrolled: the cursor, so the keyboard keeps its place.
  const keptRows = active && active.itemId !== NEW_ROW ? [indexOf(active.itemId)] : [];

  // The formula bar: where the cursor is, its full value and who changed it last.
  const activeLine = active && active.itemId !== NEW_ROW ? byId.get(active.itemId) : undefined;
  const activeColumn = active ? SHEET_COLUMNS[active.col] : undefined;
  const activeHistory = activeLine && activeColumn ? history.get(cellKey(activeLine.id, activeColumn.field)) : undefined;
  const activeText =
    activeLine && activeColumn ? displayValue(activeColumn.field, sync.valueOf(activeLine, activeColumn.field), priorities, currency) : '';

  const { status } = sync;
  const statusView = status.offline
    ? { icon: <DisconnectOutlined />, text: 'Offline — changes are kept and sent when you reconnect', tone: styles.statusWarn }
    : status.failed
      ? { icon: <ExclamationCircleFilled />, text: `${status.failed} change${status.failed === 1 ? '' : 's'} not saved`, tone: styles.statusError }
      : status.saving
        ? { icon: <LoadingOutlined />, text: status.pending > 1 ? `Saving ${countLabel(status.pending, 'change')}…` : 'Saving…', tone: '' }
        : status.lastSavedAt
          ? { icon: <CheckCircleFilled />, text: `All changes saved · ${timeAgo(status.lastSavedAt)}`, tone: styles.statusOk }
          : null;

  const editingOf = (user: IUserRef) => remoteEditing.find((entry) => entry.user.id === user.id);

  return (
    <div
      className={`${styles.sheet} ${fullHeight ? styles.sheetFill : ''}`}
      onBlur={(event) => {
        // Leaving the sheet adds the line typed so far (switching windows keeps the focus here, so it does not).
        const stays = event.currentTarget.contains(event.relatedTarget) || document.activeElement === event.target;
        if (!stays && !openEdit.current) addNewLine();
      }}
    >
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
            <Tooltip title="From an Excel or CSV file, or a copied table; you check the lines before they are added">
              <Button size="small" icon={<UploadOutlined />} disabled={atLineLimit} onClick={() => setImporting({ grid: [], startCol: 0 })}>
                Import
              </Button>
            </Tooltip>
          )}
          <Input
            size="small"
            allowClear
            className={styles.search}
            placeholder="Find a line…"
            aria-label="Find a line"
            value={searchText}
            onChange={(event) => search(event.target.value)}
          />
          {isViewActive(view) && (
            <span className={styles.viewChip}>
              {[
                isViewFiltered(view) && `${rows.length} of ${countLabel(sync.rows.length, 'line')}`,
                view.missing && `no ${columnOf(view.missing).label.toLowerCase()}`,
                view.sort && `sorted by ${columnOf(view.sort.field).label.toLowerCase()}`,
                activeFilters(view).length > 0 && countLabel(activeFilters(view).length, 'filter'),
              ].filter(Boolean).join(' · ')}
              {viewStale && (
                <Button size="small" type="link" onClick={() => applyView(view)}>
                  Re-apply
                </Button>
              )}
              <Button size="small" type="text" icon={<CloseOutlined />} aria-label="Clear search, sort and filters" onClick={clearView} />
            </span>
          )}
          {readOnly && <span className={styles.readOnlyNote}>Read only — changes by others appear as they save them</span>}
        </div>
        <div className={styles.tools}>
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
          {others.length > 0 && (
            <span className={styles.people} aria-label="Also here">
              {others.map((user) => {
                const where = editingOf(user);
                const line = where ? rows.findIndex((row) => row.id === where.item_id) + 1 : 0;
                const label = where
                  ? `${user.display_name} — ${SHEET_COLUMNS.find((column) => column.field === where.field)?.label}${line ? `, line ${line}` : ''}${where.is_typing ? ' (typing)' : ''}`
                  : `${user.display_name} — viewing`;
                return (
                  <Tooltip key={user.id} title={where ? `${label}. Click to go there.` : label}>
                    <button
                      type="button"
                      className={`${styles.person} ${where?.is_typing ? styles.personTyping : ''}`}
                      style={{ '--remote-color': userColor(user.id) } as React.CSSProperties}
                      aria-label={label}
                      onClick={() => where && jumpTo(where.item_id, where.field)}
                    >
                      <UserAvatar size={22} username={user.username} displayName={user.display_name} />
                    </button>
                  </Tooltip>
                );
              })}
            </span>
          )}
          <span className={`${styles.live} ${connected ? styles.liveOn : ''}`}>
            {connected ? 'Live' : 'Reconnecting…'}
          </span>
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
            <Button size="small" type="text" icon={<QuestionCircleOutlined />} aria-label="Keyboard shortcuts" />
          </Popover>
        </div>
      </div>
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
      {withoutPurpose.length > 0 && (
        <div className={styles.missingBar}>
          <span>
            <strong>{countLabel(withoutPurpose.length, 'line')} without a purpose.</strong> Every line needs one before the request is sent.
          </span>
          {view.missing !== 'purpose' && (
            <Button size="small" type="link" onClick={showMissing}>
              Show {withoutPurpose.length === 1 ? 'it' : 'them'}
            </Button>
          )}
          <FillEmptyForm
            label="Purpose"
            count={withoutPurpose.length}
            maxLength={columnOf('purpose').maxLength}
            onFill={(text) => fillEmpty(withoutPurpose, 'purpose', text)}
          >
            <Button size="small" type="link">Fill {withoutPurpose.length === 1 ? 'it' : 'all'} in…</Button>
          </FillEmptyForm>
        </div>
      )}
      <div className={styles.formulaBar} aria-live="off">
        <span className={styles.cellName}>
          {activeColumn ? `${activeColumn.label}${active?.itemId === NEW_ROW ? ' · new line' : ` · line ${indexOf(active!.itemId) + 1}`}` : '—'}
        </span>
        <span className={styles.formulaValue} title={activeText}>
          {multi && range ? `${selectedLines.length} line${selectedLines.length === 1 ? '' : 's'} × ${range.right - range.left + 1} column${range.right === range.left ? '' : 's'} selected` : activeText}
        </span>
        <span className={styles.formulaMeta}>
          {!multi && activeHistory ? describeChange(activeHistory, currentUserId) : ''}
        </span>
      </div>
      <div
        ref={scrollerRef}
        className={`${styles.scroller} ${dragging || fill ? styles.noSelect : ''}`}
        tabIndex={0}
        // Esc first drops a selected range or a line that is not added yet; only then does it close the drawer.
        data-keeps-escape={multi || (active?.itemId === NEW_ROW && Object.keys(newLine).length > 0) || undefined}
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
              {SHEET_COLUMNS.map((column) => {
                const numeric = column.kind === 'int' || column.kind === 'money';
                const label = column.field === 'unit_price' ? `${column.label} (${currency})` : column.label;
                return (
                  <th key={column.field} role="columnheader" className={numeric ? styles.num : undefined}>
                    <span className={styles.headCell}>
                      <span className={styles.headLabel}>
                        {label}
                        {column.required && !readOnly && <span className={styles.required} aria-label="required"> *</span>}
                        {column.requiredToSend && !readOnly && (
                          <Tooltip title="Required on every line before the request is sent">
                            <span className={styles.required} aria-label="required before sending"> *</span>
                          </Tooltip>
                        )}
                      </span>
                      <SheetColumnMenu field={column.field} label={column.label} numeric={numeric} view={view} onChange={applyView}
                        empty={
                          readOnly || !['unit', 'purpose', 'notes'].includes(column.field)
                            ? undefined
                            : {
                                count: linesWithout(shown, column.field).length,
                                maxLength: column.maxLength,
                                onFill: (text) => fillEmpty(shown, column.field, text),
                              }
                        }
                      />
                    </span>
                  </th>
                );
              })}
              <th role="columnheader" className={styles.num}>Line total</th>
            </tr>
          </thead>
          <tbody>
            {windowParts(rows.length, rowSpan, keptRows).map((part) => {
              if (part.kind === 'gap') {
                return (
                  <tr key={`gap-${part.from}`} aria-hidden="true" className={styles.gap}>
                    <td colSpan={SHEET_COLUMNS.length + 2} style={{ height: part.rows * rowHeight }} />
                  </tr>
                );
              }
              const { index } = part;
              const line = rows[index];
              const changedByName = changedBy.get(line.id);
              const lineTotal = Number(sync.valueOf(line, 'quantity')) * Number(sync.valueOf(line, 'unit_price'));
              const rowSelected = range !== null && index >= range.top && index <= range.bottom;
              return (
                <tr key={line.id} role="row" aria-rowindex={index + 2} className={`${index % 2 ? styles.rowAlt : ''} ${changedByName ? styles.flash : ''}`}>
                  <th
                    className={`${styles.rowHead} ${rowSelected ? styles.rowHeadSelected : ''}`}
                    scope="row"
                    onMouseDown={(event) => {
                      newRowHasCursor.current = false;
                      if (!openEdit.current) addNewLine();
                      // Clicking a line number selects the whole line (Shift extends).
                      if (!event.shiftKey) setAnchor({ itemId: line.id, col: 0 });
                      setCursor({ itemId: line.id, col: SHEET_COLUMNS.length - 1 });
                      report({ itemId: line.id, col: 0 }, false);
                    }}
                  >
                    {changedByName ? <Tooltip title={`Updated by ${changedByName}`}>{index + 1}</Tooltip> : index + 1}
                  </th>
                  {SHEET_COLUMNS.map((_, colIndex) => renderCell(line, line.id, index, colIndex))}
                  <td className={`${styles.num} ${styles.totalCell}`}>{lineTotal > 0 ? formatAmount(lineTotal, currency, 'en-US') : '—'}</td>
                </tr>
              );
            })}
            {hasNewRow && (
              <tr role="row" className={styles.newRow}>
                <th className={styles.rowHead} scope="row">+</th>
                {SHEET_COLUMNS.map((_, colIndex) => renderCell(null, NEW_ROW, rows.length, colIndex))}
                <td className={styles.addCell}>
                  {isNewLineReady(newLine) && (
                    <Button size="small" type="link" onClick={finishNewLine}>
                      Add line
                    </Button>
                  )}
                </td>
              </tr>
            )}
            {rows.length === 0 && (readOnly || hiddenCount > 0) && (
              <tr>
                <td colSpan={SHEET_COLUMNS.length + 2} className={styles.emptyState}>
                  {hiddenCount ? 'No line matches your search or filter.' : loading ? 'Loading lines…' : 'No lines yet.'}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className={styles.foot}>
              <td className={styles.rowHead} />
              <td colSpan={SHEET_COLUMNS.length}>
                {ready ? `${rows.length} line${rows.length === 1 ? '' : 's'}` : loading ? 'Loading lines…' : ''}
                {hiddenCount > 0 && ` · ${hiddenCount} hidden by your search or filter`}
                {multi && ` · ${selectedLines.length} selected`}
                {sync.rows.length >= LINE_LIMIT_WARNING && (
                  <span role="status" className={styles.lineLimit}>
                    {atLineLimit
                      ? ` · Limit reached: ${MAX_REQUISITION_LINES} lines per requisition. Put further items in another requisition.`
                      : ` · ${MAX_REQUISITION_LINES - sync.rows.length} of ${MAX_REQUISITION_LINES} lines left`}
                  </span>
                )}
              </td>
              <td className={styles.num}>{formatAmount(total, currency, 'en-US')}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {importing && (
        <ImportLinesModal
          initialGrid={importing.grid}
          startCol={importing.startCol}
          currency={currency}
          priorities={priorities}
          room={MAX_REQUISITION_LINES - sync.rows.length}
          onClose={() => setImporting(null)}
          onImport={(imported) => {
            sync.submit(imported.map((patch): SheetChange => ({ kind: 'create', patch })));
            setImporting(null);
          }}
        />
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
