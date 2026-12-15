import type { IRequisitionItem } from './types';

export function syncWarning(status: { saving: boolean; failed: number; offline: boolean }, conflicts: number, editing: boolean) {
  if (editing) return 'Finish editing the cell or press Esc to cancel.';
  if (conflicts) return 'Resolve all conflicting cells first.';
  if (status.failed) return 'Retry or discard the failed changes first.';
  if (status.saving) return status.offline ? 'Reconnect to save your changes.' : 'Wait for the sheet to finish saving.';
  return '';
}

export function reviewLines(lines: readonly IRequisitionItem[]) {
  const issues: { itemId: number; field: 'description' | 'quantity' | 'purpose' | 'unit_price'; message: string }[] = [];
  let unquoted = 0;
  let cents = 0n;
  for (const line of lines) {
    const itemId = line.id;
    if (!line.description.trim()) issues.push({ itemId, field: 'description', message: 'Add an item name' });
    const validQuantity = Number.isSafeInteger(line.quantity) && line.quantity > 0;
    if (!validQuantity) issues.push({ itemId, field: 'quantity', message: 'Enter a positive whole quantity' });
    if (!line.purpose?.trim()) issues.push({ itemId, field: 'purpose', message: 'Add a purpose' });
    if (!/^\d+(?:\.\d{1,2})?$/.test(line.unit_price)) {
      issues.push({ itemId, field: 'unit_price', message: 'Check the price' });
    } else {
      const [whole, fraction = ''] = line.unit_price.split('.');
      const price = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
      if (!price) unquoted++;
      if (validQuantity) cents += price * BigInt(line.quantity);
    }
  }
  return { issues, unquoted, cents };
}

export function money(cents: bigint) {
  return (cents / 100n).toLocaleString('en-US') + '.' + String(cents % 100n).padStart(2, '0');
}
