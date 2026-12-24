import type { IRequisitionItem, ReceiptDiscrepancy } from './types';

/** What one line of a goods receipt holds while it is being entered. */
export interface ReceiptLineState {
  accepted: number;
  rejected: number;
  serials: string[];
  notes: string;
  discrepancy: ReceiptDiscrepancy;
  /** What actually arrived, for a deviation. */
  actual: string;
}

export const EMPTY_LINE: ReceiptLineState = { accepted: 0, rejected: 0, serials: [], notes: '', discrepancy: 'none', actual: '' };

/** Units still expected on a line: ordered − accepted − closed, never below zero. */
export function outstandingOf(item: Pick<IRequisitionItem, 'quantity' | 'quantity_accepted' | 'quantity_closed' | 'quantity_outstanding'>): number {
  return item.quantity_outstanding ?? Math.max(item.quantity - (item.quantity_accepted ?? 0) - (item.quantity_closed ?? 0), 0);
}

/** A line counts in the receipt once it has accepted or rejected units. */
export const isEntered = (line: ReceiptLineState): boolean => line.accepted + line.rejected > 0;

/** What is wrong with one entered line, in a few words; null when it can be recorded. */
export function lineProblem(outstanding: number, line: ReceiptLineState): string | null {
  if (line.accepted > outstanding) return `Only ${outstanding} still expected`;
  if (line.discrepancy !== 'none' && isEntered(line) && !line.actual.trim() && !line.notes.trim()) {
    return 'Describe what arrived';
  }
  if (line.serials.length > 0 && line.accepted > 0 && line.serials.length > line.accepted) {
    return `${line.serials.length} serial numbers for ${line.accepted} accepted`;
  }
  return null;
}

/** The running totals shown under the lines. */
export function receiptSummary(lines: readonly ReceiptLineState[]): { lines: number; accepted: number; rejected: number } {
  const entered = lines.filter(isEntered);
  return {
    lines: entered.length,
    accepted: entered.reduce((sum, line) => sum + line.accepted, 0),
    rejected: entered.reduce((sum, line) => sum + line.rejected, 0),
  };
}

/** Line search: every word must be in the description, purpose or notes; "12" or "#12" also finds line 12. */
export function lineMatches(item: Pick<IRequisitionItem, 'description' | 'purpose' | 'notes'>, lineNumber: number, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (q.replace(/^#/, '') === String(lineNumber)) return true;
  const text = [item.description, item.purpose, item.notes].join(' ').toLowerCase();
  return q.split(/\s+/).every((word) => text.includes(word));
}
