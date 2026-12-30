import { cellText, findHeader, parseCsv } from './lineImport';

export interface SpreadsheetSheet {
  name: string;
  grid: string[][];
}

export const SPREADSHEET_TYPES = '.xlsx,.csv';
export const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024;

/**
 * The filled sheets of an .xlsx or .csv file as text, in the browser (nothing is uploaded). The sheet whose titles
 * are recognised comes first, so our own export opens on its lines rather than on its order summary.
 */
export async function readSpreadsheet(file: File): Promise<SpreadsheetSheet[]> {
  if (/\.csv$/i.test(file.name)) return [{ name: file.name, grid: parseCsv(await file.text()) }];
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const sheets = book.worksheets.map((sheet) => {
    const grid: string[][] = [];
    for (let row = 1; row <= sheet.rowCount; row += 1) {
      const cells: string[] = [];
      for (let col = 1; col <= sheet.columnCount; col += 1) cells.push(cellText(sheet.getRow(row).getCell(col).value));
      grid.push(cells);
    }
    return { name: sheet.name, grid };
  });
  const filled = sheets.filter((sheet) => sheet.grid.some((cells) => cells.some((text) => text.trim())));
  const known = filled.filter((sheet) => findHeader(sheet.grid));
  return [...known, ...filled.filter((sheet) => !known.includes(sheet))];
}
