import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellRef, columnLetter, columnStats, compareCells, moveCell, normalizeText, parseCellNumber, readCellValue, sheetColumns, toTsv } from './spreadsheet.ts';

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

test('reads whole-cell numbers only', () => {
  assert.equal(parseCellNumber('1,234'), 1234);
  assert.equal(parseCellNumber('-5.5'), -5.5);
  assert.equal(parseCellNumber('42 %'), 42);
  assert.equal(parseCellNumber('120 W'), 120);
  assert.equal(parseCellNumber('.5'), 0.5);
  assert.equal(parseCellNumber('R-101'), null);
  assert.equal(parseCellNumber('12 Dec 2026'), null);
  assert.equal(parseCellNumber(''), null);
});

test('sorts numbers by value, text naturally and empty cells last', () => {
  assert.deepEqual(['10', '9', '', '100'].sort(compareCells), ['9', '10', '100', '']);
  assert.deepEqual(['Bench 10', 'bench 2', 'Bench 1'].sort(compareCells), ['Bench 1', 'bench 2', 'Bench 10']);
});

test('totals a column of numbers and counts other columns', () => {
  assert.deepEqual(columnStats(['1', '2', '3', '']), { kind: 'number', count: 3, sum: 6, average: 2, min: 1, max: 3 });
  assert.deepEqual(columnStats(['Lab A', '', '—', '4']), { kind: 'text', count: 4, filled: 2 });
  assert.equal(normalizeText('  Room\n  One '), 'room one');
});
