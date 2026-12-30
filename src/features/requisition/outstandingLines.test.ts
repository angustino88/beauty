import test from 'node:test';
import assert from 'node:assert/strict';
import { firstLineIds, outstandingLinesOf } from './outstandingLines.ts';
import type { IOutstandingLine } from './types';

const line = (id: number, requisitionId: number) => ({ id, requisition: { id: requisitionId, name: `RQN-${requisitionId}` } }) as IOutstandingLine;

test('lines past the first page of a long requisition are found too', async () => {
  const stored = [...Array.from({ length: 160 }, (_, index) => line(index + 1, 24)), line(900, 25)];
  const lines = await outstandingLinesOf([24, 25, 24], async ({ page, page_size, requisition_id }) => {
    assert.ok(page_size <= 100);
    const matching = stored.filter((row) => row.requisition.id === requisition_id);
    return { data: matching.slice((page - 1) * page_size, page * page_size), count: matching.length };
  });
  assert.equal(lines.length, 161);
  assert.ok(lines.some((row) => row.id === 155));
});

test('the first line of each requisition on a page opens its block', () => {
  assert.deepEqual([...firstLineIds([line(1, 5), line(2, 5), line(3, 6)])], [1, 3]);
});
