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
  isRefused,
  restartErrorText,
  commandRequest,
  commandStatus as statusOf,
  hasViewableResult,
  logResult,
  processResult,
  commandOutput,
  commandSteps,
  commandLineSummary,
  dueAt,
  exitCodeOf,
  COMMAND_ACTIONS,
  ACTION_GROUPS,
  SOFTWARE_ACTIONS,
  isSoftwareAction,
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

test('commandRequest sends only the parameters of the action', () => {
  assert.deepEqual(commandRequest({ action: 'restart', delaySeconds: 30, ttlSeconds: 300, notifyMessage: '  ' }), {
    action: 'restart',
    params: { delay_seconds: 30 },
    ttl_seconds: 300,
  });
  assert.deepEqual(
    commandRequest({ action: 'restart', delaySeconds: 60, ttlSeconds: 900, notifyMessage: ' Save your work ', override: true, reason: ' Frozen ' }),
    { action: 'restart', params: { delay_seconds: 60, notify_message: 'Save your work' }, ttl_seconds: 900, is_booking_override: true, reason: 'Frozen' },
  );
  // A hidden field left over from another action is not sent.
  assert.deepEqual(commandRequest({ action: 'lock', delaySeconds: 30, notifyMessage: 'x', lines: 10, ttlSeconds: 300 }), { action: 'lock', ttl_seconds: 300 });
  assert.deepEqual(commandRequest({ action: 'collect_logs', ttlSeconds: 300 }), { action: 'collect_logs', params: { lines: 500 }, ttl_seconds: 300 });
  assert.deepEqual(commandRequest({ action: 'collect_logs', lines: 2000, ttlSeconds: 300 }).params, { lines: 2000 });
  // Shutdown always sends its reason; an override is ignored for an action that does not affect the user.
  assert.deepEqual(commandRequest({ action: 'shutdown', ttlSeconds: 300, reason: ' Lab closed ' }), {
    action: 'shutdown', params: { delay_seconds: 30 }, ttl_seconds: 300, reason: 'Lab closed',
  });
  assert.deepEqual(commandRequest({ action: 'list_processes', ttlSeconds: 300, override: true, reason: 'x' }), { action: 'list_processes', ttl_seconds: 300 });
});

test('status label follows the action', () => {
  const pending = (action: string) => ({ action: { value: action, label: action }, status: { value: 'reboot_pending', label: 'Reboot pending' } });
  assert.equal(statusOf(pending('restart')).label, 'Restarting');
  assert.equal(statusOf(pending('shutdown')).label, 'Shutting down');
  const quiet = statusOf({ action: { value: 'shutdown', label: 'Shut down' }, status: { value: 'succeeded', label: 'Succeeded' }, result_code: 'went_offline' });
  assert.match(quiet.hint, /computer is off/);
});

test('results are validated before they are shown', () => {
  assert.deepEqual(logResult({ lines: ['a', 3, 'b'], is_truncated: true }), { lines: ['a', 'b'], isTruncated: true });
  assert.equal(logResult({ lines: 'nope' }), null);
  assert.equal(logResult(null), null);
  const parsed = processResult({ processes: [{ pid: 4, name: 'System', user: '', cpu_percent: 1.5, memory_mb: 'x', started_at: null }, 'junk'] });
  assert.deepEqual(parsed, { processes: [{ pid: 4, name: 'System', user: '', cpuPercent: 1.5, memoryMb: 0, startedAt: null }], isTruncated: false });
  assert.equal(processResult({ lines: [] }), null);
  const row = (action: string, has_result: boolean) => ({ action: { value: action, label: action }, has_result });
  assert.equal(hasViewableResult(row('collect_logs', true)), true);
  assert.equal(hasViewableResult(row('collect_logs', false)), false); // cleared after the retention period
  assert.equal(hasViewableResult(row('a_newer_action', true)), false);
});

test('replayKey keeps the key for the same body and renews it for a new body', () => {
  let n = 0;
  const next = () => `key-${++n}`;
  const first = replayKey(null, { a: 1 }, next);
  assert.equal(first.key, 'key-1');
  assert.equal(replayKey(first, { a: 1 }, next), first);
  assert.equal(replayKey(first, { a: 2 }, next).key, 'key-2');
});

test('a refusal ends the use of a key; a lost answer or a first attempt still at work does not', () => {
  assert.equal(isRefused({ status: 409, data: { error: { code: 'command_already_open' } } }), true);
  assert.equal(isRefused({ status: 422, data: {} }), true);
  assert.equal(isRefused({ status: 409, data: { error: { code: 'request_in_progress' } } }), false);
  assert.equal(isRefused({ status: 503, data: {} }), false);
  assert.equal(isRefused({ status: 'FETCH_ERROR', error: 'offline' }), false);
  assert.equal(isRefused(new Error('x')), false);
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
  assert.match(restartErrorText(apiError('rate_limited')) ?? '', /20 commands/);
  assert.equal(restartErrorText(apiError('validation_failed')), null);
});

test('formatDelay', () => {
  assert.equal(formatDelay(30), '30 s');
  assert.equal(formatDelay(120), '2 min');
  assert.equal(formatDelay(90), '1 min 30 s');
  assert.equal(formatDelay(undefined), '');
});

test('run_command sends the command line exactly as typed, with a reason', () => {
  const line = '  Get-Service | Where Status -eq Stopped\n';
  assert.deepEqual(
    commandRequest({ action: 'run_command', ttlSeconds: 300, shell: 'powershell', commandLine: line, timeoutSeconds: 180, reason: ' Check ', delaySeconds: 30, lines: 500 }),
    { action: 'run_command', ttl_seconds: 300, params: { shell: 'powershell', command_line: line, timeout_seconds: 180 }, reason: 'Check' },
  );
  assert.deepEqual(commandRequest({ action: 'run_command', ttlSeconds: 300, commandLine: 'dir' }).params, {
    shell: 'cmd', command_line: 'dir', timeout_seconds: 60,
  });
});

test('every action belongs to a known group', () => {
  const groups = new Set(ACTION_GROUPS.map((group) => group.value));
  for (const action of COMMAND_ACTIONS) assert.ok(groups.has(action.group), action.value);
  assert.equal(COMMAND_ACTIONS.find((action) => action.value === 'run_command')?.reasonRequired, true);
});

test('command output is parsed defensively', () => {
  assert.equal(commandOutput(null), null);
  assert.equal(commandOutput({ stdout: 1, stderr: '' }), null);
  assert.deepEqual(commandOutput({ exit_code: 2, stdout: 'a', stderr: 'b', duration_ms: 40, is_truncated: true, is_timed_out: false }), {
    exitCode: 2, stdout: 'a', stderr: 'b', durationMs: 40, isTruncated: true, isTimedOut: false,
  });
  assert.equal(commandOutput({ exit_code: '0', stdout: '', stderr: '' })?.exitCode, null);
});

test('the exit code comes from the result code, so the list needs no output', () => {
  const run = (result_code: string, action = 'run_command') => ({ action: { value: action, label: action }, result_code });
  assert.equal(exitCodeOf(run('exit_code_0')), 0);
  assert.equal(exitCodeOf(run('exit_code_-1073741510')), -1073741510);
  assert.equal(exitCodeOf(run('command_timed_out')), null);
  assert.equal(exitCodeOf(run('exit_code_1', 'restart')), null);
});

test('command line summary keeps the first line', () => {
  assert.equal(commandLineSummary('ipconfig /all'), 'ipconfig /all');
  assert.equal(commandLineSummary('dir\r\nwhoami'), 'dir …');
  assert.equal(commandLineSummary('x'.repeat(80), 10), `${'x'.repeat(9)}…`);
});

const base = {
  action: { value: 'restart', label: 'Restart' },
  params: { delay_seconds: 30 },
  created_at: '2026-12-21T10:00:00Z',
  dispatched_at: null as string | null,
  acked_at: null as string | null,
  completed_at: null as string | null,
};
const states = (command: Parameters<typeof commandSteps>[0]) => commandSteps(command).map((step) => `${step.label}:${step.state}`);

test('steps follow the command from queued to its outcome', () => {
  assert.deepEqual(states({ ...base, status: { value: 'queued', label: 'Queued' } }), [
    'Queued:current', 'Picked up:todo', 'Warning the user:todo', 'Back online:todo',
  ]);
  assert.deepEqual(states({ ...base, status: { value: 'acked', label: 'Acknowledged' }, dispatched_at: 'x', acked_at: 'y' }), [
    'Queued:done', 'Picked up:done', 'Warning the user:current', 'Back online:todo',
  ]);
  assert.deepEqual(states({ ...base, status: { value: 'reboot_pending', label: 'Reboot pending' } }).slice(2), [
    'Restarting:current', 'Back online:todo',
  ]);
  assert.deepEqual(states({ ...base, status: { value: 'succeeded', label: 'Succeeded' } }).at(-1), 'Back online:done');
  assert.deepEqual(states({ ...base, action: { value: 'run_command', label: 'Run command' }, params: {}, status: { value: 'acked', label: 'Acknowledged' } })[2], 'Running:current');
});

test('a failed command marks the step where it stopped', () => {
  assert.deepEqual(states({ ...base, status: { value: 'cancelled', label: 'Cancelled' } }), [
    'Queued:done', 'Cancelled:error', 'Warning the user:todo', 'Back online:todo',
  ]);
  assert.deepEqual(states({ ...base, status: { value: 'rejected_by_agent', label: 'Rejected by agent' }, dispatched_at: 'x' })[2], 'Rejected by agent:error');
  assert.deepEqual(states({ ...base, status: { value: 'timed_out', label: 'Timed out' } }).at(-1), 'Timed out:error');
});

test('a warned action is due at acked_at plus its delay', () => {
  assert.equal(dueAt({ acked_at: null, params: { delay_seconds: 30 } }), null);
  assert.equal(dueAt({ acked_at: '2026-12-21T10:00:00Z', params: {} }), null);
  assert.equal(dueAt({ acked_at: '2026-12-21T10:00:00Z', params: { delay_seconds: 30 } }), '2026-12-21T10:00:30.000Z');
});

test('software jobs are known commands, but not tiles under Remote actions', () => {
  const tiles = new Set<string>(COMMAND_ACTIONS.map((row) => row.value));
  for (const { value } of SOFTWARE_ACTIONS) {
    assert.equal(isSoftwareAction(value), true);
    assert.equal(tiles.has(value), false);
    assert.equal(hasViewableResult({ action: { value, label: value }, has_result: true }), true);
  }
  assert.equal(isSoftwareAction('restart'), false);
  const job = (action: string, state: string) => commandSteps({
    action: { value: action, label: action }, status: { value: state, label: state }, params: {},
    created_at: '2026-12-21T10:00:00Z', dispatched_at: null, acked_at: null, completed_at: null,
  }).map((step) => step.label);
  assert.deepEqual(job('install_software', 'acked'), ['Queued', 'Picked up', 'Installing', 'Installed']);
  assert.deepEqual(job('remove_software', 'acked'), ['Queued', 'Picked up', 'Removing', 'Removed']);
});
