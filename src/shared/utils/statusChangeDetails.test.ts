import assert from 'node:assert/strict';
import test from 'node:test';
import { statusChangeDetailRows } from './statusChangeDetails.ts';

test('a downtime change hides its id and names the downtime type', () => {
  assert.deepEqual(statusChangeDetailRows({ downtime_id: 2, reason: 'maintenance' }, { reason: 'sdfsf' }), [
    { key: 'reason', label: 'Downtime type', value: 'Maintenance' },
  ]);
});

test('a detail that repeats the reason is dropped', () => {
  assert.deepEqual(statusChangeDetailRows({ downtime_id: 2, reason: 'safety_hold' }, { reason: 'Safety hold' }), []);
});

test('loan and placement details read as words and dates', () => {
  const rows = statusChangeDetailRows({
    loan_id: 7,
    borrower_name: 'Alice Stub',
    due_at: '2026-12-24T09:30:00',
    bench: { id: 4, name: 'Test Bench 004' },
    close_reason: 'returned_early',
    blockers: ['a'],
  });
  assert.deepEqual(rows, [
    { key: 'borrower_name', label: 'Borrower', value: 'Alice Stub' },
    { key: 'due_at', label: 'Due', value: '24 Dec 2026, 09:30' },
    { key: 'bench', label: 'Bench', value: 'Test Bench 004' },
    { key: 'close_reason', label: 'Closed because', value: 'Returned early' },
  ]);
});

test('anything other than a plain record gives no rows', () => {
  assert.deepEqual(statusChangeDetailRows(null), []);
  assert.deepEqual(statusChangeDetailRows(['x']), []);
});
