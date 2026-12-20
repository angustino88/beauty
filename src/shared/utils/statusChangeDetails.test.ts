import assert from 'node:assert/strict';
import test from 'node:test';
import { describeDowntime, downtimeIdOf, statusChangeDetailRows } from './statusChangeDetails.ts';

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

test('downtimeIdOf reads the downtime a change came from', () => {
  assert.equal(downtimeIdOf({ downtime_id: 2, reason: 'maintenance' }), 2);
  assert.equal(downtimeIdOf({ loan_id: 7 }), null);
  assert.equal(downtimeIdOf(null), null);
});

test('describeDowntime puts a downtime in words', () => {
  const base = {
    kind: { label: 'Planned' },
    reason: { label: 'Maintenance' },
    starts_at: '2026-12-20T01:40:00',
    ended_by: null,
  };
  assert.deepEqual(describeDowntime({ ...base, state: 'current', ends_at: null }), {
    title: 'Planned maintenance',
    period: '20 Dec 2026, 01:40 – ongoing',
    state: 'Active now',
    endedBy: null,
  });
  assert.deepEqual(
    describeDowntime({ ...base, state: 'ended', ends_at: '2026-12-20T09:15:00', ended_by: { display_name: 'Adam Stub' } }),
    { title: 'Planned maintenance', period: '20 Dec 2026, 01:40 – 20 Dec 2026, 09:15', state: 'Ended', endedBy: 'Adam Stub' },
  );
});
