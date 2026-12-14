import type { IRequisitionItem, IRequisitionPriority, IUpdateRequisitionItemPayload, SheetField } from './types';

/** Cell logic of the requisition sheet: what each column shows, how typed or pasted text is read, and paste plans. */

export type CellKind = 'text' | 'int' | 'money' | 'priority';

export interface SheetColumn {
  field: SheetField;
  label: string;
  kind: CellKind;
  required: boolean;
  maxLength?: number;
  width: number;
}

export const SHEET_COLUMNS: readonly SheetColumn[] = [
  { field: 'description', label: 'Item', kind: 'text', required: true, maxLength: 255, width: 240 },
  { field: 'quantity', label: 'Qty', kind: 'int', required: true, width: 72 },
  { field: 'unit', label: 'Unit', kind: 'text', required: false, maxLength: 32, width: 76 },
  { field: 'unit_price', label: 'Unit price', kind: 'money', required: true, width: 112 },
  { field: 'purpose', label: 'Purpose', kind: 'text', required: false, maxLength: 2000, width: 220 },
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
export function displayValue(field: SheetField, value: CellValue, priorities: readonly IRequisitionPriority[]): string {
  if (value === null || value === undefined) return '';
  if (field === 'priority_id') return priorityName(value, priorities);
  if (field === 'unit_price') {
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
  }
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
export function parseTsv(text: string): string[][] {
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
    } else if (ch === '\t') {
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
}

/** What pasting `grid` with its top-left at (`startRow`, `startCol`) would write. Unchanged cells are left out. */
export function planPaste(
  lines: readonly IRequisitionItem[],
  startRow: number,
  startCol: number,
  grid: readonly (readonly string[])[],
  priorities: readonly IRequisitionPriority[],
): PastePlan {
  const plan: PastePlan = { updates: [], creates: [], errors: [], skippedRows: 0 };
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
      return;
    }
    if (errors.length > 0) {
      plan.errors.push(...errors);
      return;
    }
    plan.creates.push({ quantity: 1, unit_price: '0.00', unit: 'pcs', ...patch });
  });
  return plan;
}

const PALETTE = ['#d4380d', '#1677ff', '#389e0d', '#c41d7f', '#d48806', '#08979c', '#531dab', '#7cb305'];

/** A stable colour per person for their cursor and avatar. */
export const userColor = (userId: number) => PALETTE[Math.abs(userId) % PALETTE.length];

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';
