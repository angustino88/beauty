import ExcelJS from 'exceljs';
import type { IPurchase, IPurchaseItem } from './types';

function cents(amount: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) throw new Error('Invalid purchase amount');
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole + fraction.padEnd(2, '0'));
}

function numeric(value: bigint) {
  if (value > 999999999999999n || value < -999999999999999n) {
    throw new Error('Amount exceeds Excel precision');
  }
  return Number(value) / 100;
}

export function purchaseWorkbook(order: IPurchase, items: IPurchaseItem[]) {
  if (order.version == null || items.length !== order.item_count ||
      items.some(item => item.purchase_id !== order.id) ||
      new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('Incomplete purchase data');
  }
  const book = new ExcelJS.Workbook();
  const summary = book.addWorksheet('Order');
  const lines = book.addWorksheet('Lines');
  const declared = cents(order.total_amount);
  let sum = 0n;
  lines.addRow(['Line ID', 'Description', 'Purpose', 'Priority', 'Quantity', 'Unit',
    'Unit price', 'Currency', 'Line value', 'Notes']);
  for (const item of [...items].sort((a, b) => a.id - b.id)) {
    const price = cents(item.unit_price);
    const value = cents(item.line_value ?? '');
    sum += value;
    lines.addRow([item.id, item.description, item.purpose, item.priority_name, item.quantity,
      item.unit, numeric(price), order.currency, numeric(value), item.notes]);
  }
  summary.addRows([
    ['Purchase order', 'Saved value'],
    ['Order number', order.purchase_order_number], ['Supplier', order.supplier],
    ['Purchase date', new Date(order.purchase_date)], ['Status', order.status_label || order.status],
    ['Currency', order.currency], ['Declared total', numeric(declared)],
    ['Line total', numeric(sum)], ['Difference', numeric(declared - sum)],
    ['Version', order.version], ['Exported (UTC)', new Date().toISOString()], ['Notes', order.notes],
  ]);
  summary.getCell('B4').numFmt = 'yyyy-mm-dd';
  const money = '#,##0.00;[Red](#,##0.00);0.00';
  for (const row of [7, 8, 9]) summary.getCell('B' + row).numFmt = money;
  for (const col of [7, 9]) lines.getColumn(col).numFmt = money;
  lines.autoFilter = 'A1:J1';
  for (const sheet of [summary, lines]) {
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.columns.forEach((col, i) => {
      col.width = sheet === summary ? [24, 48][i] : [12, 36, 28, 16, 14, 12, 20, 14, 20, 36][i];
      col.alignment = { vertical: 'top', wrapText: true };
    });
    const header = sheet.getRow(1);
    header.height = 22;
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF17475B' } };
  }
  return book;
}

export async function downloadPurchase(order: IPurchase, items: IPurchaseItem[]) {
  const bytes = await purchaseWorkbook(order, items).xlsx.writeBuffer();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }));
  link.download = `purchase-${order.id}-v${order.version}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
