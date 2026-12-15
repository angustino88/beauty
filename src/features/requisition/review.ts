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
    const price = amountCents(line.unit_price);
    if (price === null) {
      issues.push({ itemId, field: 'unit_price', message: 'Check the price' });
    } else {
      if (!price) unquoted++;
      if (validQuantity) cents += price * BigInt(line.quantity);
    }
  }
  return { issues, unquoted, cents };
}

export function money(cents: bigint): string {
  if (cents < 0n) return '-' + money(-cents);
  return (cents / 100n).toLocaleString('en-US') + '.' + String(cents % 100n).padStart(2, '0');
}

export function amountCents(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export function netSettled(payments: readonly { amount: string; transaction_type: string }[]) {
  let total = 0n;
  for (const payment of payments) {
    const amount = amountCents(payment.amount);
    if (amount === null || !['payment', 'refund'].includes(payment.transaction_type)) return null;
    total += payment.transaction_type === 'refund' ? -amount : amount;
  }
  return total;
}
