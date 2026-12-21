import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellRef, columnLetter, moveCell, readCellValue, sheetColumns, toTsv } from './spreadsheet.ts';

test('names columns like a spreadsheet', () => {
  assert.deepEqual([0, 1, 25, 26, 27, 51, 52, 701, 702].map(columnLetter), ['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA']);
  assert.equal(cellRef(3, 1), 'B4');
});

test('keeps leaf columns in order and drops hidden and excluded ones', () => {
  const columns = [
    { key: 'id' },
    { key: 'image' },
    { key: 'group', children: [{ key: 'city' }, { key: 'floor', hidden: true }] },
    { key: 'gone', hidden: true },
    { key: 'actions' },
  ];
  assert.deepEqual(sheetColumns(columns, ['image', 'actions']).map((c) => c.key), ['id', 'city']);
});

test('reads values by key, dotted path or path array', () => {
  const record = { name: 'Lab A', location: { room: { name: 'R1' } }, count: 0 };
  assert.equal(readCellValue(record, 'name'), 'Lab A');
  assert.equal(readCellValue(record, 'location.room.name'), 'R1');
  assert.equal(readCellValue(record, ['location', 'room', 'name']), 'R1');
  assert.equal(readCellValue(record, 'count'), 0);
  assert.equal(readCellValue(record, 'missing.deep'), undefined);
  assert.equal(readCellValue(record, undefined), undefined);
});

test('moves the active cell within the grid', () => {
  const size = { rows: 10, columns: 4, page: 5 };
  const at = { row: 2, column: 1 };
  assert.deepEqual(moveCell(at, 'ArrowDown', size), { row: 3, column: 1 });
  assert.deepEqual(moveCell(at, 'ArrowLeft', size), { row: 2, column: 0 });
  assert.deepEqual(moveCell({ row: 0, column: 0 }, 'ArrowUp', size), { row: 0, column: 0 });
  assert.deepEqual(moveCell({ row: 9, column: 3 }, 'ArrowRight', size), { row: 9, column: 3 });
  assert.deepEqual(moveCell(at, 'ArrowDown', size, true), { row: 9, column: 1 });
  assert.deepEqual(moveCell(at, 'Home', size), { row: 2, column: 0 });
  assert.deepEqual(moveCell(at, 'End', size, true), { row: 9, column: 3 });
  assert.deepEqual(moveCell(at, 'PageDown', size), { row: 7, column: 1 });
  assert.deepEqual(moveCell(at, 'PageUp', size), { row: 0, column: 1 });
  assert.equal(moveCell(at, 'a', size), null);
});

test('copies as tab-separated text that Excel splits into cells', () => {
  assert.equal(toTsv([['SKU', 'Name'], ['R-1', 'Room\u00a0one'], ['R-2', 'Says "hi"\tthere']]), 'SKU\tName\nR-1\tRoom one\nR-2\t"Says ""hi""\tthere"');
});
