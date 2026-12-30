import { SHEET_COLUMNS, parseCell, parseDelimited, type CellValue, type NewLine } from './sheet.ts';
import type { IRequisitionPriority, SheetField } from './types';

/**
 * Reading lines from a spreadsheet: which column holds what, and which cells need fixing before a row can become a
 * line. Nothing is dropped silently: every row with a value is either ready or listed with its problem.
 */

/** Column titles people use, normalised (see `normalise`). Our own Excel export and the sheet's titles are among them. */
const HEADERS: Record<SheetField, readonly string[]> = {
  description: ['item', 'item name', 'item description', 'description', 'name', 'product', 'product name', 'article', 'material', 'part'],
  quantity: ['qty', 'quantity', 'order quantity', 'ordered'],
  unit: ['unit', 'units', 'uom', 'unit of measure'],
  unit_price: ['unit price', 'price', 'price per unit', 'estimated unit price', 'unit cost'],
  purpose: ['purpose', 'purpose justification', 'justification', 'reason'],
  priority_id: ['priority'],
  notes: ['notes', 'note', 'comment', 'comments', 'remark', 'remarks'],
};
/** How far down a title row is looked for: exports often start with a heading or two. */
const HEADER_SEARCH_ROWS = 10;

const normalise = (text: string) =>
  text.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** What each spreadsheet column is; null leaves it out. */
export type ImportColumns = (SheetField | null)[];

export interface ImportHeader {
  row: number;
  columns: ImportColumns;
}

function matchRow(cells: readonly string[]): ImportColumns {
  const taken = new Set<SheetField>();
  return cells.map((text) => {
    const title = normalise(text);
    const field = (Object.keys(HEADERS) as SheetField[]).find((key) => !taken.has(key) && HEADERS[key].includes(title));
    if (!field) return null;
    taken.add(field);
    return field;
  });
}

/** The title row, recognised by an item column and at least one more known title. */
export function findHeader(grid: readonly (readonly string[])[]): ImportHeader | null {
  for (let row = 0; row < Math.min(grid.length, HEADER_SEARCH_ROWS); row += 1) {
    const columns = matchRow(grid[row]);
    if (columns.includes('description') && columns.filter(Boolean).length >= 2) return { row, columns };
  }
  return null;
}

/** Without titles, columns are taken in the sheet's order, starting where the person pasted. */
export function columnsInOrder(grid: readonly (readonly string[])[], startCol = 0): ImportColumns {
  const width = Math.max(0, ...grid.map((cells) => cells.length));
  return Array.from({ length: width }, (_, index) => SHEET_COLUMNS[startCol + index]?.field ?? null);
}

/** Assigns a field to one column; a field is read from one column only, so it leaves the one that had it. */
export const assignColumn = (columns: ImportColumns, index: number, field: SheetField | null): ImportColumns =>
  columns.map((current, position) => (position === index ? field : field !== null && current === field ? null : current));

export type ImportCells = Partial<Record<SheetField, string>>;

export interface ImportRow {
  /** Row number in the spreadsheet, from 1. */
  row: number;
  cells: ImportCells;
}

/** The rows below the titles as text per field; rows without any value are left out. */
export function importRows(grid: readonly (readonly string[])[], columns: ImportColumns, headerRow: number | null): ImportRow[] {
  const first = headerRow === null ? 0 : headerRow + 1;
  return grid.slice(first).flatMap((texts, offset) => {
    const cells: ImportCells = {};
    columns.forEach((field, index) => {
      if (field) cells[field] = (texts[index] ?? '').trim();
    });
    return Object.values(cells).some((text) => text) ? [{ row: first + offset + 1, cells }] : [];
  });
}

export interface CheckedRow {
  line: NewLine;
  errors: Partial<Record<SheetField, string>>;
}

/** Reads one row. A mapped quantity must be there; other blank cells fall back to the new line's defaults. */
export function checkImportRow(cells: ImportCells, priorities: readonly IRequisitionPriority[]): CheckedRow {
  const line: NewLine = {};
  const errors: CheckedRow['errors'] = {};
  for (const [key, text] of Object.entries({ description: '', ...cells })) {
    const field = key as SheetField;
    if (!text.trim() && field !== 'description' && field !== 'quantity') continue;
    const parsed = parseCell(field, text, priorities);
    if (parsed.ok) line[field] = parsed.value as CellValue;
    else errors[field] = parsed.error;
  }
  return { line, errors };
}

/** Currencies named in a "Currency" column that differ from the requisition's: prices are not converted. */
export function otherCurrencies(grid: readonly (readonly string[])[], header: ImportHeader | null, currency: string): string[] {
  if (!header) return [];
  const index = grid[header.row].findIndex((text) => normalise(text) === 'currency');
  if (index < 0) return [];
  const found = grid.slice(header.row + 1).map((cells) => (cells[index] ?? '').trim().toUpperCase());
  return [...new Set(found)].filter((code) => /^[A-Z]{3}$/.test(code) && code !== currency.toUpperCase());
}

/** The text of a cell value read from an .xlsx file (formula, link and rich text cells hold objects). */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  // Excel stores 0.1 + 0.2 as 0.30000000000000004: show the number the person sees.
  if (typeof value === 'number') return String(Number(value.toFixed(10)));
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value !== 'object') return String(value);
  const cell = value as { result?: unknown; richText?: { text?: string }[]; text?: unknown; error?: unknown };
  if (Array.isArray(cell.richText)) return cell.richText.map((part) => part.text ?? '').join('');
  if ('result' in cell) return cellText(cell.result);
  if ('text' in cell) return cellText(cell.text);
  return '';
}

/** Reads a .csv file: the delimiter is the one its first line uses most. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.slice(0, clean.search(/[\r\n]|$/));
  const [delimiter] = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length);
  return parseDelimited(clean, delimiter);
}
