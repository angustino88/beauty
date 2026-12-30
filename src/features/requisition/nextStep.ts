import { countLabel } from '../../shared/utils/countLabel.ts';
import { outstandingOf } from './receiptLines.ts';
import type { IRequisition, IRequisitionItem } from './types';

export interface LineProgress {
  lines: number;
  /** Lines with nothing left to arrive (received, or the rest closed). */
  settled: number;
}

export const lineProgress = (items: readonly IRequisitionItem[]): LineProgress => ({
  lines: items.length,
  settled: items.filter((item) => outstandingOf(item) === 0).length,
});

/**
 * What a requisition is waiting for once it left draft (a draft lists its requirements instead), or null when nothing
 * is. The steps come from the server: only a requisition the server lets move to "ordered" is waiting for its order.
 */
export function nextStepOf(
  order: Pick<IRequisition, 'status' | 'allowed_transitions'>,
  progress: LineProgress,
): { title: string; detail?: string } | null {
  const status = (order.status || '').toLowerCase();
  if (status !== 'submitted' && status !== 'ordered') return null;
  const open = progress.lines - progress.settled;
  const lines = progress.lines ? `${countLabel(open, 'line')} of ${progress.lines.toLocaleString('en-US')} still expected.` : undefined;
  if (status === 'submitted' && order.allowed_transitions?.some((step) => step.value === 'ordered')) {
    return { title: 'Next: the company places the order', detail: 'Record it here once the company confirms it. Goods that arrive earlier can be received already.' };
  }
  return { title: 'Next: receive the goods', detail: lines };
}
