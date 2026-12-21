import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bookingConflict,
  commandErrorCode,
  commandStatus,
  formatDelay,
  isCancellable,
  isOpenCommand,
  openCommand,
  replayKey,
  restartErrorText,
  restartRequest,
} from './commandModel.ts';

const status = (value: string) => ({ status: { value, label: value } });
const apiError = (code: string, details: unknown[] = []) => ({ status: 409, data: { error: { code, message: 'x', details } } });

test('open and cancellable follow the backend state machine', () => {
  for (const value of ['queued', 'dispatched', 'acked', 'reboot_pending']) assert.equal(isOpenCommand(status(value)), true, value);
  for (const value of ['succeeded', 'failed', 'timed_out', 'expired', 'cancelled', 'rejected_by_agent']) {
    assert.equal(isOpenCommand(status(value)), false, value);
    assert.equal(isCancellable(status(value)), false, value);
  }
  assert.equal(isCancellable(status('queued')), true);
  assert.equal(isCancellable(status('dispatched')), true);
  assert.equal(isCancellable(status('acked')), false);
  assert.equal(isCancellable(status('reboot_pending')), false);
});

test('status tone and label, with a neutral fallback for an unknown value', () => {
  assert.deepEqual(commandStatus({ status: { value: 'succeeded', label: 'Succeeded' } }).tone, 'success');
  assert.equal(commandStatus(status('timed_out')).tone, 'danger');
  const unknown = commandStatus({ status: { value: 'later', label: 'Later' } });
  assert.deepEqual(unknown, { label: 'Later', tone: 'neutral', hint: '' });
});

test('openCommand picks the newest open command', () => {
  const rows = [
    { ...status('succeeded'), created_at: '2026-12-21T10:03:00Z' },
    { ...status('queued'), created_at: '2026-12-21T10:02:00Z' },
    { ...status('acked'), created_at: '2026-12-21T10:01:00Z' },
  ];
  assert.equal(openCommand(rows)?.created_at, '2026-12-21T10:02:00Z');
  assert.equal(openCommand([rows[0]]), undefined);
});

test('restartRequest trims and only sends the override with a reason', () => {
  assert.deepEqual(restartRequest({ delaySeconds: 30, ttlSeconds: 300, notifyMessage: '  ' }), {
    action: 'restart',
    params: { delay_seconds: 30 },
    ttl_seconds: 300,
  });
  assert.deepEqual(restartRequest({ delaySeconds: 60, ttlSeconds: 900, notifyMessage: ' Save your work ', override: true, reason: ' Frozen ' }), {
    action: 'restart',
    params: { delay_seconds: 60, notify_message: 'Save your work' },
    ttl_seconds: 900,
    is_booking_override: true,
    reason: 'Frozen',
  });
});

test('replayKey keeps the key for the same body and renews it for a new body', () => {
  let n = 0;
  const next = () => `key-${++n}`;
  const first = replayKey(null, { a: 1 }, next);
  assert.equal(first.key, 'key-1');
  assert.equal(replayKey(first, { a: 1 }, next), first);
  assert.equal(replayKey(first, { a: 2 }, next).key, 'key-2');
});

test('bookingConflict reads the refusal details', () => {
  const error = apiError('booking_in_progress', [
    { field: 'booking_code', code: 'booking_in_progress', message: 'BK-0042' },
    { field: 'holder', code: 'booking_in_progress', message: 'Ana Lee' },
    { field: 'ends_at', code: 'booking_in_progress', message: '2026-12-21T12:00:00Z' },
  ]);
  assert.deepEqual(bookingConflict(error), { bookingCode: 'BK-0042', holder: 'Ana Lee', endsAt: '2026-12-21T12:00:00Z' });
  assert.equal(bookingConflict(apiError('command_already_open')), null);
  assert.equal(bookingConflict(new Error('x')), null);
});

test('error codes map to explanations', () => {
  assert.equal(commandErrorCode({ data: { error: { code: 'rate_limited' } } }), 'rate_limited');
  assert.equal(commandErrorCode('nope'), null);
  assert.match(restartErrorText(apiError('feature_unavailable')) ?? '', /not set up/);
  assert.match(restartErrorText(apiError('command_already_open')) ?? '', /still running/);
  assert.equal(restartErrorText(apiError('validation_failed')), null);
});

test('formatDelay', () => {
  assert.equal(formatDelay(30), '30 s');
  assert.equal(formatDelay(120), '2 min');
  assert.equal(formatDelay(90), '1 min 30 s');
  assert.equal(formatDelay(undefined), '');
});
