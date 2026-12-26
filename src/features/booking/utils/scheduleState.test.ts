import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rejectedOutcome, scheduleStateOf, worstOutcome } from './scheduleState.ts';

test('the schedule is ready only when bookings and downtime are both complete', () => {
  assert.equal(scheduleStateOf('complete', 'complete'), 'ready');
});

test('a member who may not read downtime gets a note, not an error', () => {
  assert.equal(scheduleStateOf('complete', 'forbidden'), 'bookings-only');
});

test('bookings that did not load are a failure, whatever happened to downtime', () => {
  assert.equal(scheduleStateOf('failed', 'forbidden'), 'failed');
  assert.equal(scheduleStateOf('forbidden', 'complete'), 'failed');
  assert.equal(scheduleStateOf('complete', 'failed'), 'failed');
});

test('a truncated answer is partial, because retrying would not help', () => {
  assert.equal(scheduleStateOf('truncated', 'complete'), 'partial');
  assert.equal(scheduleStateOf('truncated', 'forbidden'), 'partial');
  assert.equal(scheduleStateOf('complete', 'truncated'), 'partial');
});

test('only a 403 counts as forbidden', () => {
  assert.equal(rejectedOutcome({ status: 403 }), 'forbidden');
  assert.equal(rejectedOutcome({ status: 500 }), 'failed');
  assert.equal(rejectedOutcome({ status: 'FETCH_ERROR' }), 'failed');
  assert.equal(rejectedOutcome(undefined), 'failed');
});

test('the worst outcome of several requests wins', () => {
  assert.equal(worstOutcome(['complete', 'complete']), 'complete');
  assert.equal(worstOutcome(['complete', 'forbidden', 'failed']), 'failed');
  assert.equal(worstOutcome([]), 'complete');
});
