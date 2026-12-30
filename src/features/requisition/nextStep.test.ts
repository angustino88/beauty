import test from 'node:test';
import assert from 'node:assert/strict';
import { lineProgress, nextStepOf } from './nextStep.ts';
import type { IRequisitionItem } from './types';

const item = (quantity: number, accepted: number, closed = 0) => ({ quantity, quantity_accepted: accepted, quantity_closed: closed }) as IRequisitionItem;
const ordered = { value: 'ordered', label: 'Record company order' };

test('a line counts as complete once nothing is left to arrive', () => {
  assert.deepEqual(lineProgress([item(2, 2), item(2, 1), item(2, 1, 1), item(2, 0)]), { lines: 4, settled: 2 });
});

test('a sent request waits for its order, an ordered one for its goods, a finished one for nothing', () => {
  const progress = { lines: 160, settled: 40 };
  assert.match(nextStepOf({ status: 'submitted', allowed_transitions: [ordered] }, progress)!.title, /places the order/);
  assert.deepEqual(nextStepOf({ status: 'ordered', allowed_transitions: [] }, progress), {
    title: 'Next: receive the goods',
    detail: '120 lines of 160 still expected.',
  });
  for (const status of ['draft', 'received', 'returned', 'cancelled']) assert.equal(nextStepOf({ status, allowed_transitions: [ordered] }, progress), null);
});
