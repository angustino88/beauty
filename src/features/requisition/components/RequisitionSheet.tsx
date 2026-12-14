import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Popconfirm, Popover, Tooltip } from 'antd';
import { DeleteOutlined, RedoOutlined, UndoOutlined } from '@ant-design/icons';
import { notify } from '@/shared/notifications';
import styles from './RequisitionSheet.module.css';
import type { IRequisitionEditing, IRequisitionItem, IRequisitionPriority, SheetField } from '../types';
import {
  SHEET_COLUMNS,
  UNIT_SUGGESTIONS,
  cellValue,
  displayValue,
  editValue,
  fillGrid,
  inRange,
  parseCell,
  parseTsv,
  planClear,
  planPaste,
  rangeOf,
  rangeToTsv,
  sameValue,
  userColor,
  type CellRange,
  type CellValue,
  type PasteUpdate,
} from '../sheet';
import type { CellConflict, LinePatch, SheetChange } from '../sheetSync';
import { useSheetSync } from '../hooks/useSheetSync';
import type { EditingCell, RemoteChange } from '../hooks/useRequisitionLive';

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

const fmt = (value: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

const firstName = (name: string) => name.split(/\s+/)[0] || name;

const timeAgo = (at: number) => {
  const seconds = Math.round((Date.now() - at) / 1000);
  return seconds < 10 ? 'just now' : seconds < 60 ? `${seconds} s ago` : `${Math.round(seconds / 60)} min ago`;
};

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

interface RequisitionSheetProps {
  requisitionId: number;
  currency: string;
  lines: IRequisitionItem[];
  loading: boolean;
  readOnly: boolean;
  priorities: IRequisitionPriority[];
  /** Cells other people have selected or are typing in. */
  remoteEditing: IRequisitionEditing[];
  /** Lines other people changed moments ago (highlighted). */
  changes: RemoteChange[];
  /** The latest change by someone else, for screen readers. */
  announcement: string;
  connected: boolean;
  onEditingChange: (cell: EditingCell | null) => void;
}

/**
 * Spreadsheet editing of a draft's lines, shared live with everyone who has the requisition open.
 *
 * Keyboard: arrows move (Shift extends, Ctrl/⌘ jumps to the edge), Enter/F2 or typing edits, Tab moves on,
 * Delete clears, Ctrl/⌘+Z / Y undo and redo, Ctrl/⌘+A selects all, copy and paste work with Excel.
 * Saving is automatic and ordered (`useSheetSync`); other people's cursors and saves appear as they happen.
 */
export const RequisitionSheet: React.FC<RequisitionSheetProps> = ({
  requisitionId,
  currency,
  lines,
  loading,
  readOnly,
  priorities,
  remoteEditing,
  changes,
  announcement,
  connected,
  onEditingChange,
}) => {
  const sync = useSheetSync({ requisitionId, currency, lines, enabled: !readOnly });
  const rows = sync.rows;
  const [cursor, setCursor] = useState<Pos | null>(null);
  const [anchor, setAnchor] = useState<Pos | null>(null);
  const [edit, setEditState] = useState<Edit | null>(null);
  const [dragging, setDragging] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  // The edit currently open, read by event handlers (a blur after Enter must not save twice).
  const openEdit = useRef<Edit | null>(null);
  const setEdit = (next: Edit | null) => {
    openEdit.current = next;
    setEditState(next);
  };

  const rowIds = useMemo(() => [...rows.map((line) => line.id), ...(readOnly ? [] : [NEW_ROW])], [rows, readOnly]);
  const byId = useMemo(() => new Map(rows.map((line) => [line.id, line])), [rows]);
  const indexOf = (itemId: number) => rowIds.indexOf(itemId);

  // Positions whose line disappeared (removed by someone) fall back to nothing selected.
  const active = cursor && indexOf(cursor.itemId) >= 0 ? cursor : null;
  const range: CellRange | null = useMemo(() => {
    if (!active) return null;
    const from = anchor && rowIds.includes(anchor.itemId) ? anchor : active;
    return rangeOf({ row: rowIds.indexOf(from.itemId), col: from.col }, { row: rowIds.indexOf(active.itemId), col: active.col });
  }, [active, anchor, rowIds]);
  const multi = range !== null && (range.top !== range.bottom || range.left !== range.right);
  const selectedLines = range ? rows.slice(range.top, Math.min(range.bottom, rows.length - 1) + 1) : [];

  const remoteByCell = useMemo(() => {
    const map = new Map<string, IRequisitionEditing[]>();
    for (const entry of remoteEditing) {
      const key = `${entry.item_id}:${entry.field}`;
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
    () => new Map(sync.conflicts.map((conflict) => [`${conflict.itemId}:${conflict.field}`, conflict])),
    [sync.conflicts],
  );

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
    if (line && conflictByCell.has(`${line.id}:${field}`)) return; // decide the conflict first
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

  const clearRange = () => {
    if (!range || readOnly) return;
    const updates = planClear(shownRows(), range, priorities);
    if (updates.length === 0) {
      if (!multi) notify.info(`${SHEET_COLUMNS[range.left].label} cannot be empty`);
      return;
    }
    sync.submit(toEdits(updates));
  };

  const deleteLines = (targets: IRequisitionItem[]) => {
    sync.submit(targets.map((line) => ({ kind: 'delete', itemId: line.id, version: line.version ?? 1 })));
    setAnchor(null);
  };

  const onGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (edit) return; // the editor handles its own keys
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
    if (handler) {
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
    const plan = planPaste(shownRows(), target.top, target.left, grid, priorities);
    const total = plan.updates.length + plan.creates.length;
    if (total === 0) {
      notify.info(plan.errors.length ? `Nothing pasted: ${plan.errors[0].error.toLowerCase()}` : 'Nothing to change');
      return;
    }
    sync.submit([
      ...toEdits(plan.updates),
      ...plan.creates.map((patch): SheetChange => ({ kind: 'create', patch: patch as LinePatch })),
    ]);
    const skipped = [
      plan.errors.length && `${plan.errors.length} invalid cell${plan.errors.length === 1 ? '' : 's'}`,
      plan.skippedRows && `${plan.skippedRows} new row${plan.skippedRows === 1 ? '' : 's'} without an item name`,
    ].filter(Boolean);
    if (skipped.length) notify.warning('Some pasted cells were skipped', { description: `${skipped.join(', ')}.` });
    // Select what was pasted.
    const lastRow = Math.min(target.top + grid.length - 1, rowIds.length - 1);
    const lastCol = Math.min(target.left + Math.max(...grid.map((cells) => cells.length)) - 1, SHEET_COLUMNS.length - 1);
    setAnchor({ itemId: rowIds[target.top], col: target.left });
    setCursor({ itemId: rowIds[lastRow], col: lastCol });
  };

  const jumpTo = (conflict: CellConflict) => {
    const col = SHEET_COLUMNS.findIndex((column) => column.field === conflict.field);
    select({ itemId: conflict.itemId, col });
    focusGrid();
  };

  const total = rows.reduce((sum, line) => sum + Number(sync.valueOf(line, 'quantity')) * Number(sync.valueOf(line, 'unit_price')), 0);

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
    const key = `${rowId}:${column.field}`;
    const remote = line ? remoteByCell.get(key) : undefined;
    const typingRemote = remote?.find((entry) => entry.is_typing);
    const conflict = line ? conflictByCell.get(key) : undefined;
    const state = line ? sync.stateOf(line, column.field) : undefined;
    const numeric = column.kind === 'int' || column.kind === 'money';
    const value = line ? sync.valueOf(line, column.field) : null;
    const unpriced = column.field === 'unit_price' && Number(value) === 0;
    const text = line && !unpriced ? displayValue(column.field, value, priorities) : '';
    const selected = range !== null && multi && inRange(range, rowIndex, colIndex);
    const classes = [
      styles.cell,
      numeric ? styles.num : '',
      readOnly ? styles.readonlyCell : '',
      selected ? styles.selected : '',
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
        title={!isEditing && text.length > 24 ? text : state === 'failed' ? 'Not saved — use Retry above' : undefined}
        onMouseDown={(event) => {
          if (isEditing || event.button !== 0) return;
          // An open editor elsewhere saves on its own blur.
          select({ itemId: rowId, col: colIndex }, event.shiftKey);
          setDragging(true);
        }}
        onMouseEnter={() => {
          if (dragging && !edit) select({ itemId: rowId, col: colIndex }, true);
        }}
        onDoubleClick={() => startEdit({ itemId: rowId, col: colIndex })}
      >
        {content}
        {remote && !isEditing && (
          <i className={`${styles.remoteTag} ${typingRemote ? '' : styles.remoteTagQuiet}`}>
            {remote.map((entry) => firstName(entry.user.name)).join(', ')}
            {typingRemote ? ' ✎' : ''}
          </i>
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

  const { status } = sync;
  const statusText = status.offline
    ? 'Offline — changes are kept and sent when you reconnect'
    : status.failed
      ? `${status.failed} change${status.failed === 1 ? '' : 's'} not saved`
      : status.saving
        ? 'Saving…'
        : status.lastSavedAt
          ? `All changes saved · ${timeAgo(status.lastSavedAt)}`
          : '';

  return (
    <div className={styles.sheet}>
      <div className={styles.bar}>
        {readOnly ? (
          <p className={styles.hint}>Read only. Other people’s changes appear as they save them.</p>
        ) : (
          <div className={styles.tools}>
            <Tooltip title={`Undo (${MOD}+Z)`}>
              <Button size="small" icon={<UndoOutlined />} aria-label="Undo" disabled={!sync.canUndo} onClick={() => sync.undo()} />
            </Tooltip>
            <Tooltip title={`Redo (${MOD}+Y)`}>
              <Button size="small" icon={<RedoOutlined />} aria-label="Redo" disabled={!sync.canRedo} onClick={() => sync.redo()} />
            </Tooltip>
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
            <span
              className={`${styles.status} ${status.failed || status.offline ? styles.statusWarn : ''}`}
              role="status"
              aria-live="polite"
            >
              {statusText}
              {status.failed > 0 && !status.offline && (
                <>
                  <Button size="small" type="link" onClick={sync.retryFailed}>Retry</Button>
                  <Button size="small" type="link" danger onClick={sync.discardFailed}>Discard</Button>
                </>
              )}
            </span>
          </div>
        )}
        <span className={`${styles.live} ${connected ? styles.liveOn : ''}`}>
          {connected ? 'Live' : 'Reconnecting… changes still sync every 10 s'}
        </span>
      </div>
      {sync.conflicts.length > 0 && (
        <div className={styles.conflictBar} role="alert">
          {sync.conflicts.length === 1 ? 'A cell needs' : `${sync.conflicts.length} cells need`} your decision: someone
          else saved it while you were editing.
          <Button size="small" type="link" onClick={() => jumpTo(sync.conflicts[0])}>Review</Button>
        </div>
      )}
      <div
        ref={scrollerRef}
        className={`${styles.scroller} ${dragging ? styles.noSelect : ''}`}
        tabIndex={0}
        role="grid"
        aria-label="Requisition lines"
        aria-rowcount={rowIds.length + 1}
        aria-colcount={SHEET_COLUMNS.length + 2}
        aria-multiselectable
        aria-busy={loading}
        aria-describedby={`sheet-keys-${requisitionId}`}
        onKeyDown={onGridKeyDown}
        onCopy={onCopy}
        onPaste={onPaste}
      >
        <table className={styles.grid}>
          <colgroup>
            <col style={{ width: 40 }} />
            {SHEET_COLUMNS.map((column) => (
              <col key={column.field} style={{ width: column.width }} />
            ))}
            <col style={{ width: 112 }} />
          </colgroup>
          <thead>
            <tr role="row">
              <th className={styles.rowHead} role="columnheader" aria-label="Line number">#</th>
              {SHEET_COLUMNS.map((column) => (
                <th
                  key={column.field}
                  role="columnheader"
                  className={column.kind === 'int' || column.kind === 'money' ? styles.num : undefined}
                >
                  {column.field === 'unit_price' ? `${column.label} (${currency})` : column.label}
                  {column.required && !readOnly && <span className={styles.required} aria-label="required"> *</span>}
                </th>
              ))}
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
                  <td className={`${styles.num} ${styles.readonlyCell}`}>{lineTotal > 0 ? fmt(lineTotal) : '—'}</td>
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
          </tbody>
          <tfoot>
            <tr className={styles.foot}>
              <td className={styles.rowHead} />
              <td colSpan={SHEET_COLUMNS.length}>
                {rows.length} line{rows.length === 1 ? '' : 's'}
                {multi && range && ` · ${selectedLines.length} selected`}
              </td>
              <td className={styles.num}>{fmt(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p id={`sheet-keys-${requisitionId}`} className={styles.hint}>
        {readOnly
          ? 'Arrows move · Shift+arrows select · copy works with Excel'
          : `Enter or type to edit · Tab next cell · Shift+arrows select · Delete clears · ${MOD}+Z undo · paste from Excel`}
      </p>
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
