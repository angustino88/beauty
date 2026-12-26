import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scheduleStateOf } from './scheduleState.ts';

test('the schedule is ready only when bookings and downtime are both complete', () => {
  assert.equal(scheduleStateOf('complete', 'complete'), 'ready');
});

test('either request failing is a failure, whatever happened to the other', () => {
  assert.equal(scheduleStateOf('failed', 'complete'), 'failed');
  assert.equal(scheduleStateOf('complete', 'failed'), 'failed');
  assert.equal(scheduleStateOf('truncated', 'failed'), 'failed');
});

test('a truncated answer is partial, because retrying would not help', () => {
  assert.equal(scheduleStateOf('truncated', 'complete'), 'partial');
  assert.equal(scheduleStateOf('complete', 'truncated'), 'partial');
});
