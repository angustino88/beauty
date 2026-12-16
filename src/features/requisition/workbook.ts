import ExcelJS from 'exceljs';
import type { IRequisition, IRequisitionItem } from './types';

/** Decimal string to integer cents; refuses anything the API would not send. */
function cents(amount: string): bigint {
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) throw new Error('Invalid requisition amount');
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole + fraction.padEnd(2, '0'));
}

function numeric(value: bigint): number {
  if (value > 999_999_999_999_999n || value < -999_999_999_999_999n) {
    throw new Error('Amount exceeds Excel precision');
  }
  return Number(value) / 100;
}

/** Text cells only: ExcelJS writes strings as literal shared strings, never as formulas. */
const text = (value: string | null | undefined) => value ?? '';

/**
 * A saved copy of one requisition: an Order sheet and every line on a Lines sheet.
 * Fails closed when the lines do not belong to the requisition or some are missing.
 */
export function requisitionWorkbook(order: IRequisition, items: IRequisitionItem[]): ExcelJS.Workbook {
  if (
    order.version == null ||
    items.length !== order.item_count ||
    items.some((item) => item.requisition_id !== undefined && item.requisition_id !== order.id) ||
    new Set(items.map((item) => item.id)).size !== items.length
  ) {
    throw new Error('Incomplete requisition data');
  }
  const book = new ExcelJS.Workbook();
  const summary = book.addWorksheet('Order');
  const lines = book.addWorksheet('Lines');
  const declared = cents(order.total_amount || '0.00');
  let sum = 0n;
  lines.addRow(['Line ID', 'Description', 'Purpose', 'Priority', 'Quantity', 'Unit',
    'Unit price', 'Currency', 'Line value', 'Notes']);
  for (const item of [...items].sort((a, b) => a.id - b.id)) {
    const price = cents(item.unit_price || '0.00');
    const value = cents(item.line_value ?? '0.00');
    sum += value;
    lines.addRow([item.id, text(item.description), text(item.purpose), text(item.priority_name), item.quantity,
      text(item.unit), numeric(price), order.currency, numeric(value), text(item.notes)]);
  }
  summary.addRows([
    ['Requisition', 'Saved value'],
    ['Requisition no.', text(order.requisition_number)],
    [order.counterparty_label ?? 'Vendor', text(order.supplier)],
    ['Request date', order.request_date ? new Date(`${order.request_date}T00:00:00Z`) : ''],
    ['Status', text(order.status_label || order.status)],
    ['Currency', order.currency],
    ['Agreed total', numeric(declared)],
    ['Line total', numeric(sum)],
    ['Difference', numeric(declared - sum)],
    ['Version', order.version],
    ['Exported (UTC)', new Date().toISOString()],
    ['Justification', text(order.notes)],
    ['Channel', text(order.channel?.label)],
    ['Company PO', text(order.purchase_order_number)],
  ]);
  summary.getCell('B4').numFmt = 'yyyy-mm-dd';
  const money = '#,##0.00;[Red](#,##0.00);0.00';
  for (const row of [7, 8, 9]) summary.getCell(`B${row}`).numFmt = money;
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

export async function downloadRequisitionWorkbook(order: IRequisition, items: IRequisitionItem[]): Promise<void> {
  const bytes = await requisitionWorkbook(order, items).xlsx.writeBuffer();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }));
  link.download = `${order.requisition_number || `requisition-${order.id}`}-v${order.version}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}
