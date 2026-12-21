/** Pure helpers for the spreadsheet view (SpreadsheetDialog): columns, cell
    references, keyboard moves and tab-separated copy that pastes into Excel. */

type SheetColumnLike = { key?: unknown; dataIndex?: unknown; hidden?: boolean; children?: SheetColumnLike[] };

/** 0 → A, 25 → Z, 26 → AA, the way a spreadsheet names its columns. */
export function columnLetter(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

/** The address of a cell, e.g. B4 for the second column of the fourth row. */
export function cellRef(row: number, column: number): string {
  return `${columnLetter(column)}${row + 1}`;
}

/** Leaf columns in display order, without hidden ones or the keys left out. */
export function sheetColumns<C extends SheetColumnLike>(columns: readonly C[], exclude: readonly string[] = []): C[] {
  return columns.flatMap((column) => {
    if (column.hidden) return [];
    if (column.children?.length) return sheetColumns(column.children as C[], exclude);
    return exclude.includes(String(column.key)) ? [] : [column];
  });
}

/** Read a cell's raw value the way the table does: a key, or a path as an array or "a.b". */
export function readCellValue(record: unknown, dataIndex: unknown): unknown {
  if (dataIndex == null || dataIndex === '') return undefined;
  const path = Array.isArray(dataIndex) ? dataIndex.map(String) : String(dataIndex).split('.');
  return path.reduce<unknown>(
    (value, key) => (value != null && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined),
    record,
  );
}

export type CellPosition = { row: number; column: number };

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));

/** Where a key press moves the active cell, or null for keys the grid leaves alone. */
export function moveCell(
  from: CellPosition,
  key: string,
  size: { rows: number; columns: number; page: number },
  jump = false,
): CellPosition | null {
  const lastRow = size.rows - 1;
  const lastColumn = size.columns - 1;
  switch (key) {
    case 'ArrowUp': return { row: jump ? 0 : clamp(from.row - 1, lastRow), column: from.column };
    case 'ArrowDown': return { row: jump ? lastRow : clamp(from.row + 1, lastRow), column: from.column };
    case 'ArrowLeft': return { row: from.row, column: jump ? 0 : clamp(from.column - 1, lastColumn) };
    case 'ArrowRight': return { row: from.row, column: jump ? lastColumn : clamp(from.column + 1, lastColumn) };
    case 'Home': return jump ? { row: 0, column: 0 } : { row: from.row, column: 0 };
    case 'End': return jump ? { row: lastRow, column: lastColumn } : { row: from.row, column: lastColumn };
    case 'PageUp': return { row: clamp(from.row - size.page, lastRow), column: from.column };
    case 'PageDown': return { row: clamp(from.row + size.page, lastRow), column: from.column };
    default: return null;
  }
}

/** One cell as Excel reads it from the clipboard: quoted when it holds a tab, line break or quote. */
function tsvCell(text: string): string {
  const flat = text.replace(/\u00a0/g, ' ').trim();
  return /[\t\n\r"]/.test(flat) ? `"${flat.replace(/"/g, '""')}"` : flat;
}

/** Rows of cell text as tab-separated lines, which paste into Excel as a grid. */
export function toTsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map(tsvCell).join('\t')).join('\n');
}

/** Lower-case, single-spaced text for find. */
export function normalizeText(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** A cell's number when the whole cell reads as one, e.g. "1,234", "-5.5", "42 %", "120 W". */
export function parseCellNumber(text: string): number | null {
  const match = /^([-+]?)(\d{1,3}(?:,\d{3})+|\d+)?(\.\d+)?\s*(%|[a-zA-Z]{1,3})?$/.exec(text.trim());
  if (!match || (!match[2] && !match[3])) return null;
  const value = Number(`${match[1]}${(match[2] ?? '0').replace(/,/g, '')}${match[3] ?? ''}`);
  return Number.isFinite(value) ? value : null;
}

/** Sort order for two cells: numbers by value, text in natural order, empty cells last. */
export function compareCells(a: string, b: string): number {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  const x = parseCellNumber(a);
  const y = parseCellNumber(b);
  if (x !== null && y !== null) return x - y;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export type ColumnStats =
  | { kind: 'number'; count: number; sum: number; average: number; min: number; max: number }
  | { kind: 'text'; count: number; filled: number };

/** What a spreadsheet's status bar shows for a column: totals when every filled cell is a number. */
export function columnStats(texts: readonly string[]): ColumnStats {
  const filled = texts.filter((text) => text.trim() !== '' && text.trim() !== '—');
  const numbers = filled.map(parseCellNumber);
  if (filled.length && numbers.every((value) => value !== null)) {
    const values = numbers as number[];
    const sum = values.reduce((total, value) => total + value, 0);
    return { kind: 'number', count: values.length, sum, average: sum / values.length, min: Math.min(...values), max: Math.max(...values) };
  }
  return { kind: 'text', count: texts.length, filled: filled.length };
}
