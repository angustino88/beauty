import { formatAmount } from '../../shared/currency/format.ts';
import { lineMatches } from './receiptLines.ts';
import type { ILineCellChange, IRequisitionItem, IRequisitionPriority, IUpdateRequisitionItemPayload, SheetField } from './types';

/** Cell logic of the requisition sheet: what each column shows, how typed or pasted text is read, and paste plans. */

export type CellKind = 'text' | 'int' | 'money' | 'priority';

export interface SheetColumn {
  field: SheetField;
  label: string;
  kind: CellKind;
  required: boolean;
  /** The line may be saved without it, but the request can't leave draft until every line has one. */
  requiredToSend?: boolean;
  maxLength?: number;
  width: number;
}

/** Lines per requisition (the server refuses more); a bigger request is split into another requisition. */
export const MAX_REQUISITION_LINES = 500;
/** Show the limit in the footer from this many lines on. */
export const LINE_LIMIT_WARNING = 450;

export const SHEET_COLUMNS: readonly SheetColumn[] = [
  { field: 'description', label: 'Item', kind: 'text', required: true, maxLength: 255, width: 240 },
  { field: 'quantity', label: 'Qty', kind: 'int', required: true, width: 72 },
  { field: 'unit', label: 'Unit', kind: 'text', required: false, maxLength: 32, width: 76 },
  { field: 'unit_price', label: 'Unit price', kind: 'money', required: true, width: 112 },
  { field: 'purpose', label: 'Purpose', kind: 'text', required: false, requiredToSend: true, maxLength: 2000, width: 220 },
  { field: 'priority_id', label: 'Priority', kind: 'priority', required: false, width: 108 },
  { field: 'notes', label: 'Notes', kind: 'text', required: false, maxLength: 2000, width: 200 },
];

export const UNIT_SUGGESTIONS = ['pcs', 'units', 'sets', 'boxes', 'licenses', 'm'] as const;

export const MAX_QUANTITY = 1_000_000;

export type CellValue = string | number | null;

export type ParseResult = { ok: true; value: CellValue } | { ok: false; error: string };

export const columnOf = (field: SheetField): SheetColumn => SHEET_COLUMNS.find((column) => column.field === field)!;

/** The saved value of one cell, in the form the API takes back. */
export function cellValue(item: IRequisitionItem, field: SheetField): CellValue {
  switch (field) {
    case 'description':
      return item.description;
    case 'quantity':
      return item.quantity;
    case 'unit':
      return item.unit || null;
    case 'unit_price':
      return (Number(item.unit_price) || 0).toFixed(2);
    case 'purpose':
      return item.purpose || null;
    case 'priority_id':
      return item.priority_id ?? null;
    case 'notes':
      return item.notes ?? '';
  }
}

const priorityName = (id: CellValue, priorities: readonly IRequisitionPriority[]) =>
  id === null ? '' : (priorities.find((priority) => priority.id === id)?.name ?? `#${id}`);

/** Text shown in (and copied from) a cell. */
export function displayValue(
  field: SheetField,
  value: CellValue,
  priorities: readonly IRequisitionPriority[],
  currency = 'EUR',
): string {
  if (value === null || value === undefined) return '';
  if (field === 'priority_id') return priorityName(value, priorities);
  if (field === 'unit_price') return formatAmount(Number(value), currency, 'en-US');
  return String(value);
}

/** Text an editor starts from (prices without grouping, so they parse back unchanged). */
export function editValue(field: SheetField, value: CellValue, priorities: readonly IRequisitionPriority[]): string {
  if (value === null || value === undefined) return '';
  if (field === 'priority_id') return priorityName(value, priorities);
  return String(value);
}

/** Reads a typed or pasted amount: `1,234.50`, `1 234,5`, `€ 12`, `12.5`. */
function parseMoney(text: string): string | null {
  let s = text.replace(/[\s\u00a0]|[A-Za-z\u20ac$\u00a3\u00a5\u20ab]/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) {
    // The last separator is the decimal one.
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (/^\d+,\d{1,2}$/.test(s)) {
    s = s.replace(',', '.');
  } else {
    s = s.replace(/,/g, '');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s).toFixed(2);
}

export function parseCell(field: SheetField, text: string, priorities: readonly IRequisitionPriority[]): ParseResult {
  const column = columnOf(field);
  const trimmed = text.trim();
  if (column.kind === 'text') {
    if (!trimmed) {
      if (column.required) return { ok: false, error: `${column.label} is required` };
      return { ok: true, value: field === 'notes' ? '' : null };
    }
    if (column.maxLength && trimmed.length > column.maxLength) {
      return { ok: false, error: `At most ${column.maxLength} characters` };
    }
    return { ok: true, value: trimmed };
  }
  if (column.kind === 'int') {
    const digits = trimmed.replace(/[\s,]/g, '');
    if (!/^\d+$/.test(digits)) return { ok: false, error: 'Enter a whole number' };
    const value = Number(digits);
    if (value < 1 || value > MAX_QUANTITY) return { ok: false, error: `Between 1 and ${MAX_QUANTITY.toLocaleString('en-US')}` };
    return { ok: true, value };
  }
  if (column.kind === 'money') {
    if (!trimmed) return { ok: true, value: '0.00' };
    const value = parseMoney(trimmed);
    return value === null ? { ok: false, error: 'Enter an amount such as 12.50' } : { ok: true, value };
  }
  if (!trimmed) return { ok: true, value: null };
  const needle = trimmed.replace(/^#/, '').toLowerCase();
  const match = priorities.find(
    (priority) =>
      priority.name.toLowerCase() === needle || priority.code.toLowerCase() === needle || String(priority.id) === needle,
  );
  return match ? { ok: true, value: match.id } : { ok: false, error: 'Unknown priority' };
}

export const sameValue = (a: CellValue, b: CellValue) => (a ?? null) === (b ?? null);

type LinePatch = Omit<IUpdateRequisitionItemPayload, 'currency'>;

export function patchFor(field: SheetField, value: CellValue): LinePatch {
  return { [field]: value } as LinePatch;
}

/**
 * After a 412, whether this person's change can be applied to the latest saved line without overwriting anyone:
 * true when nobody changed the fields being written since this person started.
 */
export function canRebase(base: IRequisitionItem, latest: IRequisitionItem, fields: readonly SheetField[]): boolean {
  return fields.every((field) => sameValue(cellValue(base, field), cellValue(latest, field)));
}

/** Parses clipboard text from a spreadsheet (tab-separated; quoted cells may hold tabs, newlines and `""`). */
export const parseTsv = (text: string): string[][] => parseDelimited(text, '\t');

/** Parses tab-, comma- or semicolon-separated text; quoted cells may hold the delimiter, newlines and `""`. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const input = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function toTsv(rows: readonly (readonly string[])[]): string {
  const quote = (value: string) => (/[\t\n"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  return rows.map((row) => row.map(quote).join('\t')).join('\n');
}

export interface PasteUpdate {
  item: IRequisitionItem;
  patch: LinePatch;
  fields: SheetField[];
}

export interface PastePlan {
  updates: PasteUpdate[];
  /** New lines for pasted rows below the last line (only rows with a description). */
  creates: LinePatch[];
  errors: { row: number; field: SheetField; error: string }[];
  skippedRows: number;
  /** Pasted rows (indexes into the pasted grid) that could not become new lines: without an item name or with an invalid cell. */
  rejected: number[];
}

/** What pasting `grid` with its top-left at (`startRow`, `startCol`) would write. Unchanged cells are left out. */
export function planPaste(
  lines: readonly IRequisitionItem[],
  startRow: number,
  startCol: number,
  grid: readonly (readonly string[])[],
  priorities: readonly IRequisitionPriority[],
): PastePlan {
  const plan: PastePlan = { updates: [], creates: [], errors: [], skippedRows: 0, rejected: [] };
  grid.forEach((cells, offset) => {
    if (cells.every((text) => !text.trim())) return;
    const rowIndex = startRow + offset;
    const item = lines[rowIndex];
    const patch: LinePatch = {};
    const fields: SheetField[] = [];
    const errors: PastePlan['errors'] = [];
    cells.forEach((text, colOffset) => {
      const column = SHEET_COLUMNS[startCol + colOffset];
      if (!column) return;
      const parsed = parseCell(column.field, text, priorities);
      if (!parsed.ok) {
        errors.push({ row: rowIndex, field: column.field, error: parsed.error });
        return;
      }
      if (item && sameValue(cellValue(item, column.field), parsed.value)) return;
      Object.assign(patch, patchFor(column.field, parsed.value));
      fields.push(column.field);
    });
    if (item) {
      plan.errors.push(...errors);
      if (fields.length > 0) plan.updates.push({ item, patch, fields });
      return;
    }
    // A pasted row below the last line becomes a new line when it has a valid description.
    if (!patch.description) {
      plan.skippedRows += 1;
      plan.rejected.push(offset);
      return;
    }
    if (errors.length > 0) {
      plan.errors.push(...errors);
      plan.rejected.push(offset);
      return;
    }
    plan.creates.push({ quantity: 1, unit_price: '0.00', unit: 'pcs', ...patch });
  });
  return plan;
}

/** The values typed so far into the sheet's empty last row; it becomes a line once it is complete. */
export type NewLine = Partial<Record<SheetField, CellValue>>;

/**
 * Puts one typed cell into the new line. An empty cell takes its value out again, so the line falls back to the
 * default (one piece, price to be quoted).
 */
export function setNewLineCell(
  line: NewLine,
  field: SheetField,
  text: string,
  priorities: readonly IRequisitionPriority[],
): { ok: true; line: NewLine } | { ok: false; error: string } {
  if (!text.trim()) {
    const rest = { ...line };
    delete rest[field];
    return { ok: true, line: rest };
  }
  const parsed = parseCell(field, text, priorities);
  return parsed.ok ? { ok: true, line: { ...line, [field]: parsed.value } } : { ok: false, error: parsed.error };
}

/** The new line can be saved: the server needs an item name, everything else has a default. */
export const isNewLineReady = (line: NewLine) => Boolean(line.description);

/** Lines without a value in `field`. */
export const linesWithout = (lines: readonly IRequisitionItem[], field: SheetField) =>
  lines.filter((line) => !cellValue(line, field));

/** Writes one value into every line whose `field` is still empty; filled cells are left alone. */
export function planFillEmpty(
  lines: readonly IRequisitionItem[],
  field: SheetField,
  text: string,
  priorities: readonly IRequisitionPriority[],
): { ok: true; updates: PasteUpdate[] } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: 'Enter a value' };
  const parsed = parseCell(field, text, priorities);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    updates: linesWithout(lines, field).map((item) => ({ item, patch: patchFor(field, parsed.value), fields: [field] })),
  };
}

const PALETTE = ['#d4380d', '#1677ff', '#389e0d', '#c41d7f', '#d48806', '#08979c', '#531dab', '#7cb305'];

/** A stable colour per person for their cursor and the ring around their avatar (UserAvatar). */
export const userColor = (userId: number) => PALETTE[Math.abs(userId) % PALETTE.length];

/** A rectangular selection of cells (row indexes into the lines, column indexes into SHEET_COLUMNS). */
export interface CellRange {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export const rangeOf = (a: { row: number; col: number }, b: { row: number; col: number }): CellRange => ({
  top: Math.min(a.row, b.row),
  bottom: Math.max(a.row, b.row),
  left: Math.min(a.col, b.col),
  right: Math.max(a.col, b.col),
});

export const inRange = (range: CellRange, row: number, col: number) =>
  row >= range.top && row <= range.bottom && col >= range.left && col <= range.right;

export const rangeSize = (range: CellRange) => (range.bottom - range.top + 1) * (range.right - range.left + 1);

/** The selected cells as clipboard text (rows beyond the last line are ignored). */
export function rangeToTsv(
  lines: readonly IRequisitionItem[],
  range: CellRange,
  priorities: readonly IRequisitionPriority[],
): string {
  const rows: string[][] = [];
  for (let row = range.top; row <= Math.min(range.bottom, lines.length - 1); row += 1) {
    const cells: string[] = [];
    for (let col = range.left; col <= range.right; col += 1) {
      const field = SHEET_COLUMNS[col].field;
      cells.push(editValue(field, cellValue(lines[row], field), priorities));
    }
    rows.push(cells);
  }
  return toTsv(rows);
}

/** Clearing a range: optional cells become empty; required cells (item, quantity, price) are left as they are. */
export function planClear(lines: readonly IRequisitionItem[], range: CellRange, priorities: readonly IRequisitionPriority[]): PasteUpdate[] {
  const updates: PasteUpdate[] = [];
  for (let row = range.top; row <= Math.min(range.bottom, lines.length - 1); row += 1) {
    const item = lines[row];
    const patch: LinePatch = {};
    const fields: SheetField[] = [];
    for (let col = range.left; col <= range.right; col += 1) {
      const column = SHEET_COLUMNS[col];
      if (column.required) continue;
      const parsed = parseCell(column.field, '', priorities);
      if (parsed.ok && !sameValue(cellValue(item, column.field), parsed.value)) {
        Object.assign(patch, patchFor(column.field, parsed.value));
        fields.push(column.field);
      }
    }
    if (fields.length) updates.push({ item, patch, fields });
  }
  return updates;
}

/** Excel's fill: one copied value pasted onto a selection fills every selected cell. */
export function fillGrid(text: string, range: CellRange): string[][] | null {
  const grid = parseTsv(text);
  if (grid.length !== 1 || grid[0].length !== 1 || rangeSize(range) === 1) return null;
  return Array.from({ length: range.bottom - range.top + 1 }, () =>
    Array.from({ length: range.right - range.left + 1 }, () => grid[0][0]),
  );
}

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/**
 * Where dragging the fill handle from `source` to `to` fills: the source stretched along the axis the pointer moved
 * furthest from it, clamped to the existing lines (row `lastRow`). Null while the pointer is still inside it.
 */
export function fillTarget(source: CellRange, to: { row: number; col: number }, lastRow: number): CellRange | null {
  const down = to.row - source.bottom;
  const up = source.top - to.row;
  const right = to.col - source.right;
  const left = source.left - to.col;
  const vertical = Math.max(down, up);
  const horizontal = Math.max(right, left);
  if (vertical <= 0 && horizontal <= 0) return null;
  if (vertical >= horizontal) {
    return down > 0
      ? { ...source, bottom: Math.min(to.row, lastRow) }
      : { ...source, top: Math.max(to.row, 0) };
  }
  return right > 0
    ? { ...source, right: Math.min(to.col, SHEET_COLUMNS.length - 1) }
    : { ...source, left: Math.max(to.col, 0) };
}

/** Excel's fill handle: repeat the source cells over the target range (unchanged and invalid cells are skipped). */
export function planFill(
  lines: readonly IRequisitionItem[],
  source: CellRange,
  target: CellRange,
  priorities: readonly IRequisitionPriority[],
): PastePlan {
  const height = source.bottom - source.top + 1;
  const width = source.right - source.left + 1;
  const bottom = Math.min(target.bottom, lines.length - 1);
  const grid: string[][] = [];
  for (let row = target.top; row <= bottom; row += 1) {
    const cells: string[] = [];
    for (let col = target.left; col <= target.right; col += 1) {
      const fromRow = source.top + wrap(row - source.top, height);
      const fromCol = source.left + wrap(col - source.left, width);
      const field = SHEET_COLUMNS[fromCol].field;
      cells.push(editValue(field, cellValue(lines[fromRow], field), priorities));
    }
    grid.push(cells);
  }
  return planPaste(lines, target.top, target.left, grid, priorities);
}

/** One person's way of looking at the sheet: it never changes what others see. */
export interface SheetView {
  sort: { field: SheetField; direction: 'asc' | 'desc' } | null;
  /** Case-insensitive "contains" per column. */
  filters: Partial<Record<SheetField, string>>;
  /** Words looked for anywhere in the line; all of them must be found. */
  search?: string;
  /** Only lines where this column is still empty. */
  missing?: SheetField | null;
}

export const EMPTY_VIEW: SheetView = { sort: null, filters: {} };

export const activeFilters = (view: SheetView) =>
  (Object.entries(view.filters) as [SheetField, string][]).filter(([, text]) => text.trim() !== '');

/** The view leaves lines out (a sort alone does not). */
export const isViewFiltered = (view: SheetView) =>
  activeFilters(view).length > 0 || Boolean(view.search?.trim()) || Boolean(view.missing);

export const isViewActive = (view: SheetView) => view.sort !== null || isViewFiltered(view);

function sortKey(line: IRequisitionItem, field: SheetField, priorities: readonly IRequisitionPriority[]): number | string | null {
  const value = cellValue(line, field);
  if (value === null || value === '') return null;
  if (field === 'quantity' || field === 'unit_price') return Number(value);
  if (field === 'priority_id') {
    const index = priorities.findIndex((priority) => priority.id === value);
    return index < 0 ? null : index;
  }
  return String(value);
}

/**
 * The line ids `view` shows, in order. The sheet keeps this order until the person applies the view again (as Excel
 * does), so a row does not jump away while someone edits it.
 */
export function arrangeView(
  lines: readonly IRequisitionItem[],
  view: SheetView,
  priorities: readonly IRequisitionPriority[],
): number[] {
  const filters = activeFilters(view).map(([field, text]) => [field, text.trim().toLocaleLowerCase()] as const);
  const kept = lines.filter((line, index) =>
    lineMatches(line, index + 1, view.search ?? '') &&
    (!view.missing || !cellValue(line, view.missing)) &&
    filters.every(([field, text]) =>
      displayValue(field, cellValue(line, field), priorities).toLocaleLowerCase().includes(text),
    ),
  );
  const { sort } = view;
  if (sort) {
    const sign = sort.direction === 'asc' ? 1 : -1;
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    kept.sort((a, b) => {
      const x = sortKey(a, sort.field, priorities);
      const y = sortKey(b, sort.field, priorities);
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1; // blanks last either way
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
      return sign * order;
    });
  }
  return kept.map((line) => line.id);
}

/**
 * Lines in the order a view was applied with. Lines added since (by anyone) are shown at the end, so nothing new is
 * hidden; removed lines drop out.
 */
export function rowsInView<T extends { id: number }>(rows: readonly T[], arranged: readonly number[] | null, existedAtApply: ReadonlySet<number> | null): T[] {
  if (!arranged || !existedAtApply) return [...rows];
  const byId = new Map(rows.map((row) => [row.id, row]));
  const ordered = arranged.flatMap((id) => byId.get(id) ?? []);
  const added = rows.filter((row) => !existedAtApply.has(row.id));
  return [...ordered, ...added];
}

/** "3 min ago", or a date once it is a day old. */
export const relativeTime = (iso: string, now = Date.now()) => {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
};

/** "Changed by Ben Ito · 3 min ago" for the hover card and the formula bar. */
export const describeChange = (change: ILineCellChange, currentUserId: number | null | undefined, now = Date.now()) => {
  const who = change.actor ? (change.actor.id === currentUserId ? 'You' : change.actor.display_name) : 'an API client';
  return `${change.is_creation ? 'Added by' : 'Changed by'} ${who} · ${relativeTime(change.changed_at, now)}`;
};

