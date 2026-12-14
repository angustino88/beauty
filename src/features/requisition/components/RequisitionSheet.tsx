import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Popconfirm, Popover, Tooltip } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import styles from './RequisitionSheet.module.css';
import type {
  ICreateRequisitionItemPayload,
  IRequisitionEditing,
  IRequisitionItem,
  IRequisitionPriority,
  IUpdateRequisitionItemPayload,
  SheetField,
} from '../types';
import { getItemEtag } from '../mapper';
import {
  useCreateRequisitionItemMutation,
  useDeleteRequisitionItemMutation,
  useLazyGetRequisitionLineQuery,
  useUpdateRequisitionItemMutation,
} from '../api';
import {
  SHEET_COLUMNS,
  UNIT_SUGGESTIONS,
  canRebase,
  cellValue,
  displayValue,
  editValue,
  parseCell,
  parseTsv,
  planPaste,
  sameValue,
  toTsv,
  userColor,
  type CellValue,
} from '../sheet';
import type { EditingCell, RemoteChange } from '../hooks/useRequisitionLive';

const NEW_ROW = -1;

/** The selected cell: a line (by id, so remote inserts and deletes do not move it) or the "new line" row. */
interface Cursor {
  itemId: number;
  col: number;
}

interface Edit extends Cursor {
  text: string;
  /** The line as it was when editing started: its version guards the save. */
  base: IRequisitionItem | null;
  error?: string;
}

interface Conflict {
  itemId: number;
  field: SheetField;
  mine: CellValue;
  latest: IRequisitionItem;
}

type LinePatch = Omit<IUpdateRequisitionItemPayload, 'currency'>;

const cellKey = (itemId: number, field: SheetField) => `${itemId}:${field}`;

const errorStatus = (err: unknown) =>
  err && typeof err === 'object' && 'status' in err ? (err as { status: unknown }).status : undefined;

const fmt = (value: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

interface RequisitionSheetProps {
  requisitionId: number;
  currency: string;
  lines: IRequisitionItem[];
  loading: boolean;
  readOnly: boolean;
  priorities: IRequisitionPriority[];
  /** Cells other people are editing right now. */
  remoteEditing: IRequisitionEditing[];
  /** Lines other people changed moments ago (highlighted). */
  changes: RemoteChange[];
  connected: boolean;
  onEditingChange: (cell: EditingCell | null) => void;
}

/**
 * Spreadsheet view of a draft's lines: arrow keys, Tab and Enter move and edit, typing replaces a cell, paste
 * takes a block from Excel. Each cell saves on its own against the version it was edited from; when someone saved
 * the same line meanwhile, the save is retried only if they changed other cells, otherwise the cell asks.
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
  connected,
  onEditingChange,
}) => {
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [edit, setEditState] = useState<Edit | null>(null);
  // Optimistic values until the reloaded line carries a newer version than the one edited.
  const [pending, setPending] = useState<Record<string, { value: CellValue; version: number | undefined }>>({});
  // The edit currently open, read by event handlers (an input's blur after Enter must not save twice).
  const openEdit = useRef<Edit | null>(null);
  const setEdit = (next: Edit | null) => {
    openEdit.current = next;
    setEditState(next);
  };
  const [conflicts, setConflicts] = useState<Record<string, Conflict>>({});
  const [pasting, setPasting] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [updateItem] = useUpdateRequisitionItemMutation();
  const [createItem] = useCreateRequisitionItemMutation();
  const [deleteItem] = useDeleteRequisitionItemMutation();
  const [loadLine] = useLazyGetRequisitionLineQuery();

  const rowIds = useMemo(() => [...lines.map((line) => line.id), ...(readOnly ? [] : [NEW_ROW])], [lines, readOnly]);
  const byId = useMemo(() => new Map(lines.map((line) => [line.id, line])), [lines]);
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

  // The selected line was removed (here or by someone else): keep the cursor on the same row position.
  const cursorRow = cursor ? rowIds.indexOf(cursor.itemId) : -1;
  const activeCursor = cursor && cursorRow >= 0 ? cursor : null;

  const cursorRowId = activeCursor?.itemId;
  const cursorCol = activeCursor?.col;
  useEffect(() => {
    if (cursorRowId === undefined) return;
    const cell = scrollerRef.current?.querySelector<HTMLElement>(`[data-row="${cursorRowId}"][data-col="${cursorCol}"]`);
    cell?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [cursorRowId, cursorCol]);

  const focusGrid = () => scrollerRef.current?.focus({ preventScroll: true });

  const move = (rowDelta: number, colDelta: number, from: Cursor | null = activeCursor) => {
    if (rowIds.length === 0) return;
    const row = from ? rowIds.indexOf(from.itemId) : 0;
    let col = (from?.col ?? 0) + colDelta;
    let nextRow = row + rowDelta;
    if (col >= SHEET_COLUMNS.length) {
      col = 0;
      nextRow += 1;
    } else if (col < 0) {
      col = SHEET_COLUMNS.length - 1;
      nextRow -= 1;
    }
    nextRow = Math.max(0, Math.min(rowIds.length - 1, nextRow));
    setCursor({ itemId: rowIds[nextRow], col });
  };

  const stopEditing = () => {
    setEdit(null);
    onEditingChange(null);
  };

  const startEdit = (at: Cursor, text?: string) => {
    if (readOnly || pasting) return;
    const field = SHEET_COLUMNS[at.col].field;
    const base = at.itemId === NEW_ROW ? null : (byId.get(at.itemId) ?? null);
    if (at.itemId !== NEW_ROW && !base) return;
    if (base && conflicts[cellKey(base.id, field)]) return; // decide the conflict first
    setEdit({ ...at, base, text: text ?? (base ? editValue(field, cellValue(base, field), priorities) : '') });
    if (base) onEditingChange({ itemId: base.id, field });
  };

  /** Saves `patch` on top of `base`; on a lost race, rebases when the same fields are untouched, else asks. */
  const save = async (base: IRequisitionItem, patch: LinePatch, fields: SheetField[], attempt = 0): Promise<boolean> => {
    const keys = fields.map((field) => cellKey(base.id, field));
    const forget = () =>
      setPending((previous) => {
        const next = { ...previous };
        keys.forEach((key) => delete next[key]);
        return next;
      });
    setPending((previous) => {
      const next = { ...previous };
      fields.forEach((field) => {
        next[cellKey(base.id, field)] = { value: (patch as Record<string, CellValue>)[field], version: base.version };
      });
      return next;
    });
    try {
      await updateItem({ requisitionId, itemId: base.id, body: { currency, ...patch }, ifMatch: getItemEtag(base) }).unwrap();
      return true;
    } catch (err) {
      forget();
      const status = errorStatus(err);
      if (status === 412 && attempt < 3) {
        let latest: IRequisitionItem;
        try {
          latest = await loadLine({ requisitionId, itemId: base.id }).unwrap();
        } catch (loadErr) {
          notify.warning(errorStatus(loadErr) === 404 ? 'Someone removed this line' : 'Unable to reload the line');
          return false;
        }
        if (canRebase(base, latest, fields)) return save(latest, patch, fields, attempt + 1);
        setConflicts((previous) => {
          const next = { ...previous };
          fields.forEach((field) => {
            next[cellKey(base.id, field)] = {
              itemId: base.id,
              field,
              mine: (patch as Record<string, CellValue>)[field],
              latest,
            };
          });
          return next;
        });
        return false;
      }
      if (status === 404) {
        notify.warning('Someone removed this line', { description: 'Your change was not saved.' });
        return false;
      }
      notify.error('Unable to save the cell', { description: getApiErrorMessage(err, 'Please try again.') });
      return false;
    }
  };

  const createLine = async (patch: LinePatch) => {
    const body = { quantity: 1, unit_price: '0.00', unit: 'pcs', ...patch, currency } as ICreateRequisitionItemPayload;
    await createItem({ requisitionId, body }).unwrap();
  };

  /** Ends the edit, saving it. Returns false (and keeps editing) when the text is not valid. */
  const commit = (current: Edit): boolean => {
    const field = SHEET_COLUMNS[current.col].field;
    const parsed = parseCell(field, current.text, priorities);
    if (current.itemId === NEW_ROW) {
      if (!current.text.trim()) {
        stopEditing();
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
      stopEditing();
      createLine({ description: String(parsed.value) }).catch((err: unknown) =>
        notify.error('Unable to add the line', { description: getApiErrorMessage(err, 'Please try again.') }),
      );
      return true;
    }
    if (!parsed.ok) {
      setEdit({ ...current, error: parsed.error });
      return false;
    }
    stopEditing();
    const base = current.base!;
    if (!sameValue(cellValue(base, field), parsed.value)) {
      void save(base, { [field]: parsed.value } as LinePatch, [field]);
    }
    return true;
  };

  const clearCell = (at: Cursor) => {
    const base = byId.get(at.itemId);
    if (!base || readOnly) return;
    const field = SHEET_COLUMNS[at.col].field;
    const parsed = parseCell(field, '', priorities);
    if (!parsed.ok) {
      notify.info(parsed.error);
      return;
    }
    if (!sameValue(cellValue(base, field), parsed.value)) void save(base, { [field]: parsed.value } as LinePatch, [field]);
  };

  const onGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (edit) return; // the editor handles its own keys
    const at = activeCursor;
    const keys: Record<string, () => void> = {
      ArrowUp: () => move(-1, 0),
      ArrowDown: () => move(1, 0),
      ArrowLeft: () => move(0, -1),
      ArrowRight: () => move(0, 1),
      Tab: () => move(0, event.shiftKey ? -1 : 1),
      Home: () => at && setCursor({ ...at, col: 0 }),
      End: () => at && setCursor({ ...at, col: SHEET_COLUMNS.length - 1 }),
      Enter: () => (at ? startEdit(at) : move(0, 0)),
      F2: () => at && startEdit(at),
      Delete: () => at && clearCell(at),
      Backspace: () => at && clearCell(at),
    };
    const handler = keys[event.key];
    if (handler) {
      event.preventDefault();
      if (!at && event.key !== 'Tab') setCursor({ itemId: rowIds[0], col: 0 });
      else handler();
      return;
    }
    if (at && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      startEdit(at, event.key);
    }
  };

  const onEditorKeyDown = (event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (!edit) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      stopEditing();
      focusGrid();
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      const current = edit;
      if (commit(current)) {
        // A new line moves down to the next new line; other cells move like a spreadsheet.
        if (current.itemId === NEW_ROW) setCursor({ itemId: NEW_ROW, col: 0 });
        else move(event.key === 'Enter' ? (event.shiftKey ? -1 : 1) : 0, event.key === 'Tab' ? (event.shiftKey ? -1 : 1) : 0, current);
        focusGrid();
      }
    }
  };

  const onCopy = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (edit || !activeCursor) return;
    const line = byId.get(activeCursor.itemId);
    if (!line) return;
    const field = SHEET_COLUMNS[activeCursor.col].field;
    event.preventDefault();
    event.clipboardData.setData('text/plain', toTsv([[editValue(field, cellValue(line, field), priorities)]]));
  };

  const onPaste = async (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (edit || readOnly || pasting) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    const start = activeCursor ?? { itemId: rowIds[0], col: 0 };
    const startRow = start.itemId === NEW_ROW ? lines.length : rowIds.indexOf(start.itemId);
    const plan = planPaste(lines, startRow, start.col, parseTsv(text), priorities);
    if (plan.updates.length === 0 && plan.creates.length === 0) {
      notify.info(plan.errors.length ? `Nothing pasted: ${plan.errors[0].error.toLowerCase()}` : 'Nothing to change');
      return;
    }
    setPasting(true);
    let saved = 0;
    let added = 0;
    let failed = 0;
    try {
      for (const update of plan.updates) {
        if (await save(update.item, update.patch, update.fields)) saved += 1;
        else failed += 1;
      }
      for (const patch of plan.creates) {
        try {
          await createLine(patch);
          added += 1;
        } catch {
          failed += 1;
        }
      }
    } finally {
      setPasting(false);
    }
    const parts = [
      saved && `${saved} line${saved === 1 ? '' : 's'} updated`,
      added && `${added} line${added === 1 ? '' : 's'} added`,
    ].filter(Boolean);
    const problems = [
      plan.errors.length && `${plan.errors.length} cell${plan.errors.length === 1 ? '' : 's'} not valid`,
      failed && `${failed} not saved`,
      plan.skippedRows && `${plan.skippedRows} new row${plan.skippedRows === 1 ? '' : 's'} without an item name`,
    ].filter(Boolean);
    (problems.length ? notify.warning : notify.success)(parts.join(', ') || 'Nothing pasted', {
      description: problems.length ? `Skipped: ${problems.join(', ')}.` : undefined,
    });
  };

  const resolveConflict = (conflict: Conflict, useMine: boolean) => {
    const key = cellKey(conflict.itemId, conflict.field);
    setConflicts((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
    if (useMine) void save(conflict.latest, { [conflict.field]: conflict.mine } as LinePatch, [conflict.field]);
  };

  const handleDelete = async (line: IRequisitionItem) => {
    try {
      await deleteItem({ requisitionId, itemId: line.id, ifMatch: getItemEtag(line) }).unwrap();
      notify.success('Line deleted');
    } catch (err) {
      notify.error('Unable to delete the line', {
        description:
          errorStatus(err) === 412
            ? 'Someone changed this line meanwhile. Review it, then delete again.'
            : getApiErrorMessage(err, 'Please try again.'),
      });
    }
  };

  const pendingFor = (line: IRequisitionItem, field: SheetField) => {
    const entry = pending[cellKey(line.id, field)];
    return entry && entry.version === line.version ? entry : undefined;
  };
  const shown = (line: IRequisitionItem, field: SheetField): CellValue => {
    const entry = pendingFor(line, field);
    return entry ? entry.value : cellValue(line, field);
  };

  const total = lines.reduce((sum, line) => sum + Number(shown(line, 'quantity')) * Number(shown(line, 'unit_price')), 0);

  const renderEditor = (current: Edit) => {
    const column = SHEET_COLUMNS[current.col];
    const numeric = column.kind === 'int' || column.kind === 'money';
    const common = {
      autoFocus: true,
      className: `${styles.editor} ${numeric ? styles.num : ''}`,
      'aria-label': `${column.label}${current.base ? ` of ${current.base.description}` : ' of a new line'}`,
      'aria-invalid': Boolean(current.error),
      onKeyDown: onEditorKeyDown,
      onBlur: () => {
        if (openEdit.current !== current) return; // already saved or cancelled by a key
        if (commit(current)) return;
        // Leaving an invalid cell drops the edit rather than trapping the person.
        notify.warning(`${column.label} not saved`, { description: current.error ?? 'The value is not valid.' });
        stopEditing();
      },
    };
    if (column.kind === 'priority') {
      return (
        <select
          {...common}
          value={current.text}
          onChange={(event) => {
            const next = { ...current, text: event.target.value };
            commit(next);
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

  const renderCell = (line: IRequisitionItem | null, rowId: number, colIndex: number) => {
    const column = SHEET_COLUMNS[colIndex];
    const isActive = activeCursor?.itemId === rowId && activeCursor.col === colIndex;
    const isEditing = edit?.itemId === rowId && edit.col === colIndex;
    const key = line ? cellKey(line.id, column.field) : '';
    const remote = line ? remoteByCell.get(key) : undefined;
    const conflict = line ? conflicts[key] : undefined;
    const numeric = column.kind === 'int' || column.kind === 'money';
    const value = line ? shown(line, column.field) : null;
    // An unpriced line reads "To be quoted", as in the table view.
    const unpriced = column.field === 'unit_price' && Number(value) === 0;
    const text = line && !unpriced ? displayValue(column.field, value, priorities) : '';
    const classes = [
      styles.cell,
      numeric ? styles.num : '',
      readOnly ? styles.readonlyCell : '',
      isActive ? styles.active : '',
      line && pendingFor(line, column.field) ? styles.pending : '',
      conflict ? styles.conflict : '',
      remote && !isActive ? styles.remote : '',
      isEditing && edit?.error ? styles.invalid : '',
    ];
    let content: React.ReactNode = text || (
      line ? (
        <span className={styles.empty}>{column.field === 'unit_price' ? 'To be quoted' : ''}</span>
      ) : colIndex === 0 && !readOnly ? (
        <span className={styles.placeholder}>Type to add a line…</span>
      ) : null
    );
    if (isEditing && edit) {
      content = (
        <Tooltip open={Boolean(edit.error) || Boolean(remote)} title={edit.error ?? (remote ? `${remote[0].user.name} is editing this cell` : '')}>
          {renderEditor(edit)}
        </Tooltip>
      );
    }
    const cell = (
      <td
        key={column.field}
        role="gridcell"
        aria-selected={isActive}
        aria-readonly={readOnly || undefined}
        data-row={rowId}
        data-col={colIndex}
        className={classes.filter(Boolean).join(' ')}
        style={remote ? ({ '--remote-color': userColor(remote[0].user.id) } as React.CSSProperties) : undefined}
        title={!isEditing && text.length > 24 ? text : undefined}
        onMouseDown={() => {
          // An open editor elsewhere saves on its own blur.
          if (!isEditing) setCursor({ itemId: rowId, col: colIndex });
        }}
        onDoubleClick={() => startEdit({ itemId: rowId, col: colIndex })}
      >
        {content}
        {remote && !isEditing && (
          <i className={styles.remoteTag} style={{ '--remote-color': userColor(remote[0].user.id) } as React.CSSProperties}>
            {remote.map((entry) => entry.user.name.split(/\s+/)[0]).join(', ')}
          </i>
        )}
      </td>
    );
    if (!conflict) return cell;
    return (
      <Popover
        key={column.field}
        open={isActive}
        placement="bottom"
        title="Changed while you were editing"
        content={
          <div className={styles.conflictPop}>
            <p>Someone saved this cell first. Nothing was overwritten.</p>
            <dl>
              <dt>Saved</dt>
              <dd>{displayValue(column.field, cellValue(conflict.latest, column.field), priorities) || '—'}</dd>
              <dt>Yours</dt>
              <dd>{displayValue(column.field, conflict.mine, priorities) || '—'}</dd>
            </dl>
            <Button size="small" onClick={() => resolveConflict(conflict, false)} style={{ marginRight: 8 }}>
              Keep saved
            </Button>
            <Button size="small" type="primary" onClick={() => resolveConflict(conflict, true)}>
              Use mine
            </Button>
          </div>
        }
      >
        {cell}
      </Popover>
    );
  };

  return (
    <div className={styles.sheet}>
      <div className={styles.bar}>
        <p className={styles.hint}>
          {readOnly ? (
            'Read only. You see other people’s changes as they save them.'
          ) : (
            <>
              <kbd>Enter</kbd> edit · <kbd>Tab</kbd> next cell · <kbd>Esc</kbd> cancel · paste a block from Excel · each cell
              saves on its own
            </>
          )}
        </p>
        <span className={`${styles.live} ${connected ? styles.liveOn : ''}`}>
          {connected ? 'Live' : 'Reconnecting… changes still sync every 10 s'}
        </span>
      </div>
      <div
        ref={scrollerRef}
        className={styles.scroller}
        tabIndex={0}
        role="grid"
        aria-label="Requisition lines"
        aria-rowcount={rowIds.length + 1}
        aria-colcount={SHEET_COLUMNS.length + 1}
        aria-busy={loading || pasting}
        onKeyDown={onGridKeyDown}
        onCopy={onCopy}
        onPaste={(event) => void onPaste(event)}
      >
        <table className={styles.grid}>
          <colgroup>
            <col style={{ width: 40 }} />
            {SHEET_COLUMNS.map((column) => (
              <col key={column.field} style={{ width: column.width }} />
            ))}
            <col style={{ width: 112 }} />
            {!readOnly && <col style={{ width: 40 }} />}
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
                </th>
              ))}
              <th role="columnheader" className={styles.num}>Line total</th>
              {!readOnly && <th role="columnheader" aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const changedByName = changedBy.get(line.id);
              const lineTotal = Number(shown(line, 'quantity')) * Number(shown(line, 'unit_price'));
              return (
                <tr key={line.id} role="row" className={changedByName ? styles.flash : undefined}>
                  <th className={styles.rowHead} scope="row">
                    {changedByName ? <Tooltip title={`Updated by ${changedByName}`}>{index + 1}</Tooltip> : index + 1}
                  </th>
                  {SHEET_COLUMNS.map((_, colIndex) => renderCell(line, line.id, colIndex))}
                  <td className={`${styles.num} ${styles.readonlyCell}`}>{lineTotal > 0 ? fmt(lineTotal) : '—'}</td>
                  {!readOnly && (
                    <td className={styles.actionsCell}>
                      <Popconfirm
                        title="Delete this line?"
                        description="It is removed from the request."
                        okText="Delete"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleDelete(line)}
                      >
                        <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Delete ${line.description}`} />
                      </Popconfirm>
                    </td>
                  )}
                </tr>
              );
            })}
            {!readOnly && (
              <tr role="row" className={styles.newRow}>
                <th className={styles.rowHead} scope="row">+</th>
                {SHEET_COLUMNS.map((_, colIndex) => renderCell(null, NEW_ROW, colIndex))}
                <td />
                <td />
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className={styles.foot}>
              <td className={styles.rowHead} />
              <td colSpan={SHEET_COLUMNS.length}>
                {lines.length} line{lines.length === 1 ? '' : 's'}
              </td>
              <td className={styles.num}>{fmt(total)}</td>
              {!readOnly && <td />}
            </tr>
          </tfoot>
        </table>
      </div>
      <datalist id={`units-${requisitionId}`}>
        {UNIT_SUGGESTIONS.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>
    </div>
  );
};
