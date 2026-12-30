import test from 'node:test';
import assert from 'node:assert/strict';
import { assignColumn, cellText, checkImportRow, columnsInOrder, findHeader, importRows, otherCurrencies, parseCsv } from './lineImport.ts';

const priorities = [{ id: 2, code: 'urgent', name: 'Urgent' }];

/** The "Lines" sheet of our own Excel export (workbook.ts). */
const EXPORT = [
  ['Line ID', 'Description', 'Purpose', 'Priority', 'Quantity', 'Unit', 'Unit price', 'Currency', 'Line value', 'Notes'],
  ['41', 'Probe A', 'Calibration', 'Urgent', '5', 'pcs', '12.5', 'EUR', '62.5', ''],
];

test('our own Excel export is read by its column titles, whatever their order', () => {
  const header = findHeader(EXPORT);
  assert.deepEqual(header, {
    row: 0,
    columns: [null, 'description', 'purpose', 'priority_id', 'quantity', 'unit', 'unit_price', null, null, 'notes'],
  });
  const [row] = importRows(EXPORT, header!.columns, header!.row);
  assert.equal(row.row, 2);
  assert.deepEqual(checkImportRow(row.cells, priorities), {
    line: { description: 'Probe A', purpose: 'Calibration', priority_id: 2, quantity: 5, unit: 'pcs', unit_price: '12.50' },
    errors: {},
  });
});

test('titles are found below a heading and with units or marks around them; data is not taken for titles', () => {
  assert.deepEqual(findHeader([['Lab order 2026'], ['Item *', 'Qty.', 'Unit price (EUR)']]), {
    row: 1,
    columns: ['description', 'quantity', 'unit_price'],
  });
  assert.equal(findHeader([['Probe A', '5', 'pcs'], ['Item', '1', 'pcs']]), null);
});

test('without titles columns follow the sheet from the cell pasted into', () => {
  assert.deepEqual(columnsInOrder([['a', 'b'], ['a', 'b', 'c']], 1), ['quantity', 'unit', 'unit_price']);
  assert.deepEqual(columnsInOrder([['a', 'b', 'c']], 5), ['priority_id', 'notes', null]);
  assert.deepEqual(assignColumn(['description', 'quantity', null], 2, 'quantity'), ['description', null, 'quantity']);
});

test('every row with a value is kept, with its problems named', () => {
  const rows = importRows([['Tray', '2'], ['', ''], ['Rack', 'two'], ['', '7']], ['description', 'quantity'], null);
  assert.deepEqual(rows.map((row) => row.row), [1, 3, 4]);
  assert.deepEqual(rows.map((row) => Object.keys(checkImportRow(row.cells, priorities).errors)), [[], ['quantity'], ['description']]);
  assert.deepEqual(checkImportRow({ description: 'Tray', unit: '', unit_price: '' }, priorities), { line: { description: 'Tray' }, errors: {} });
  assert.deepEqual(Object.keys(checkImportRow({ description: 'Tray', quantity: '' }, priorities).errors), ['quantity']);
});

test('prices in another currency are pointed out', () => {
  assert.deepEqual(otherCurrencies(EXPORT, findHeader(EXPORT), 'USD'), ['EUR']);
  assert.deepEqual(otherCurrencies(EXPORT, findHeader(EXPORT), 'eur'), []);
});

test('Excel cell values become the text the person sees', () => {
  assert.equal(cellText(0.1 + 0.2), '0.3');
  assert.equal(cellText({ formula: 'A1*2', result: 14 }), '14');
  assert.equal(cellText({ richText: [{ text: 'Probe ' }, { text: 'A' }] }), 'Probe A');
  assert.equal(cellText({ text: 'Datasheet', hyperlink: 'https://example.com' }), 'Datasheet');
  assert.equal(cellText({ error: '#REF!' }), '');
  assert.equal(cellText(null), '');
});

test('CSV files are read with the delimiter they use', () => {
  assert.deepEqual(parseCsv('\uFEFFItem;Qty\r\n"Tray; large";2\r\n'), [['Item', 'Qty'], ['Tray; large', '2']]);
  assert.deepEqual(parseCsv('Item,Qty\nTray,2'), [['Item', 'Qty'], ['Tray', '2']]);
});
