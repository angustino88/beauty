import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { getItemEtag, mapPurchase, mapPurchaseItemListResponse } from './mapper.ts';
import { purchaseWorkbook } from './workbook.ts';

const order = mapPurchase({
  id: 7, version: 3, purchase_order_number: '0007', supplier: 'München',
  purchase_date: '2026-10-02', total: { amount: '99.99', currency: 'USD' },
  status: 'draft', item_count: 500, notes: '=1+1',
});
const { data: lines } = mapPurchaseItemListResponse(Array.from({ length: 500 }, (_, i) => ({
  id: 500 - i, purchase: { id: 7 }, version: 1, description: '=1+1', quantity: 2,
  unit_price: { amount: '0.10', currency: 'USD' }, line_value: { amount: '0.20', currency: 'USD' },
})));

test('Excel round trip preserves typed cells, literal text and all 500 sorted lines', async () => {
  const bytes = await purchaseWorkbook(order, lines).xlsx.writeBuffer();
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes);
  const [summary, items] = book.worksheets;
  assert.equal(summary.getCell('B2').value, '0007');
  assert.equal(summary.getCell('B3').value, 'München');
  assert.ok(summary.getCell('B4').value instanceof Date);
  assert.equal(summary.getCell('B8').value, 100);
  assert.equal(summary.getCell('B9').value, -0.01);
  assert.equal(summary.getCell('B12').value, '=1+1');
  assert.equal(items.rowCount, 501);
  assert.equal(items.getCell('A2').value, 1);
  assert.equal(items.getCell('B2').value, '=1+1');
  assert.equal(items.getCell('G2').value, 0.1);
  assert.equal(items.getCell('I501').value, 0.2);
});

test('empty orders export, incomplete and mixed orders fail closed', () => {
  assert.equal(purchaseWorkbook({ ...order, item_count: 0 }, []).worksheets[1].rowCount, 1);
  assert.throws(() => purchaseWorkbook(order, lines.slice(1)));
  assert.throws(() => purchaseWorkbook({ ...order, id: 8 }, lines));
  assert.throws(() => getItemEtag({ id: 2, etag: '*' }));
});
