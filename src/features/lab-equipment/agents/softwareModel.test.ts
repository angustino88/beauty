import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JOB_STATUSES,
  catalogProblem,
  isDowngrade,
  isListBehind,
  isSameVersion,
  needsRestart,
  notReadyText,
  softwareErrorText,
  softwareRequest,
  softwareResult,
  softwareTarget,
  suggestedVersion,
} from './softwareModel.ts';

const version = (value: string, extra = {}) => ({ version: value, published_at: null, is_prerelease: false, is_installable: true, ...extra });
const VERSIONS = [
  version('3.0.0-beta', { is_prerelease: true }),
  version('2.1.0', { is_installable: false }),
  version('2.0.0'),
  version('1.0.0'),
];

test('the newest stable version that can be installed is offered first', () => {
  assert.equal(suggestedVersion(VERSIONS), '2.0.0');
  assert.equal(suggestedVersion(VERSIONS, '2.0.0'), '1.0.0'); // never the installed one
  assert.equal(suggestedVersion([VERSIONS[0]]), '3.0.0-beta');
  assert.equal(suggestedVersion([VERSIONS[1]]), undefined);
  assert.equal(suggestedVersion([]), undefined);
});

test('versions are compared as Chocolatey does', () => {
  for (const [left, right] of [['2.0', '2.0.0'], ['2.0.0.0', '2'], ['1.0-RC1', '1.0.0-rc1'], ['1.02', '1.2'], ['1.0+abc', '1.0']]) {
    assert.equal(isSameVersion(left, right), true, `${left} ${right}`);
  }
  for (const [left, right] of [['2.0', '2.0.1'], ['10.0', '1.0'], ['1.0', '1.0-rc1'], ['1.0', undefined]]) {
    assert.equal(isSameVersion(left, right), false, `${left} ${right}`);
  }
  assert.equal(suggestedVersion(VERSIONS, '2.0'), '1.0.0');
  assert.equal(isDowngrade(VERSIONS, '2.0', '1.0.0'), true);
});

test('a downgrade is read from the order of the list, not from the version text', () => {
  assert.equal(isDowngrade(VERSIONS, '2.0.0', '1.0.0'), true);
  assert.equal(isDowngrade(VERSIONS, '1.0.0', '2.0.0'), false);
  assert.equal(isDowngrade(VERSIONS, '0.9', '1.0.0'), false); // the installed version is not in the list
  assert.equal(isDowngrade(VERSIONS, undefined, '1.0.0'), false);
});

test('the request carries only what its action takes, and a reason only with an override', () => {
  assert.deepEqual(softwareRequest({ action: 'install_software', packageName: 'git', version: '2.0.0', ttlSeconds: 300, override: false, reason: 'x' }), {
    action: 'install_software', params: { package_name: 'git', version: '2.0.0' }, ttl_seconds: 300,
  });
  assert.deepEqual(softwareRequest({ action: 'remove_software', packageName: 'git', version: '2.0.0', ttlSeconds: 60, override: true, reason: ' Asked by the user ' }), {
    action: 'remove_software', params: { package_name: 'git' }, ttl_seconds: 60, is_booking_override: true, reason: 'Asked by the user',
  });
});

test('field errors are shown as their own sentences; other errors keep the API message', () => {
  const error = (status: number, code: string, details: unknown[] = []) => ({ status, data: { error: { code, message: 'General.', details } } });
  assert.equal(
    softwareErrorText(error(422, 'validation_failed', [
      { field: 'version', code: 'invalid', message: 'This version is not in the repository.' },
      { field: 'files', code: 'invalid', message: 'This version is not in the repository.' },
    ])),
    'This version is not in the repository.',
  );
  assert.match(softwareErrorText(error(503, 'feature_unavailable')) ?? '', /not set up/);
  assert.match(softwareErrorText(error(409, 'command_already_open')) ?? '', /still running/);
  assert.equal(softwareErrorText(error(409, 'software_not_ready')), null);
  assert.equal(softwareErrorText(undefined), null);
});

test('the state of the package list is explained, an unknown code included', () => {
  const synced = { is_configured: true, synced_at: '2026-12-30T08:00:00Z', error_code: '' };
  assert.equal(catalogProblem(synced), null);
  assert.match(catalogProblem({ ...synced, is_configured: false })?.title ?? '', /not connected/);
  assert.match(catalogProblem({ ...synced, synced_at: null })?.title ?? '', /still loading/);
  assert.match(catalogProblem({ ...synced, error_code: 'access_denied' })?.description ?? '', /access token/);
  assert.match(catalogProblem({ ...synced, error_code: 'later' })?.description ?? '', /could not read/);
  assert.equal(notReadyText({ value: 'later', label: 'A newer reason' }).description, 'A newer reason');
});

test('the installed list is behind until the agent reports after it started its last software job', () => {
  const at = (time: string) => Date.parse(`2026-12-30T${time}Z`);
  const job = (extra = {}) => ({
    action: { value: 'install_software', label: 'Install software' }, status: { value: 'succeeded', label: 'Succeeded' },
    acked_at: '2026-12-30T10:00:00Z', completed_at: '2026-12-30T10:01:00Z', ...extra,
  });
  assert.equal(isListBehind([job()], '2026-12-30T09:00:00Z', at('10:01:05')), true);
  assert.equal(isListBehind([job()], null, at('10:01:05')), true);
  assert.equal(isListBehind([job()], '2026-12-30T10:00:59Z', at('10:01:05')), false); // sent just before the result
  assert.equal(isListBehind([job()], '2026-12-30T10:01:02Z', at('10:01:05')), false);
  assert.equal(isListBehind([job()], '2026-12-30T09:00:00Z', at('10:04:00')), false); // stop asking after two minutes
  assert.equal(isListBehind([job({ acked_at: null })], '2026-12-30T09:00:00Z', at('10:01:05')), false); // never ran
  assert.equal(isListBehind([job({ action: { value: 'restart', label: 'Restart' } })], '2026-12-30T09:00:00Z', at('10:01:05')), false);
  assert.equal(isListBehind([], null, at('10:01:05')), false);
});

test('results are validated before they are shown', () => {
  assert.deepEqual(softwareResult({ exit_code: 3010, output: 'done', duration_ms: 1500, is_reboot_required: true, is_truncated: false }), {
    exitCode: 3010, output: 'done', durationMs: 1500, isRebootRequired: true, isTruncated: false,
  });
  assert.deepEqual(softwareResult({ exit_code: null, output: '', duration_ms: -1 }), {
    exitCode: null, output: '', durationMs: 0, isRebootRequired: false, isTruncated: false,
  });
  assert.equal(softwareResult({ stdout: '' }), null);
  assert.equal(softwareResult(null), null);
});

test('labels, the restart note and the status filter', () => {
  assert.equal(softwareTarget({ params: { package_name: 'git', version: '2.0.0' } }), 'git 2.0.0');
  assert.equal(softwareTarget({ params: { package_name: 'git' } }), 'git');
  const done = (action: string, code: string) => ({ action: { value: action, label: action }, status: { value: 'succeeded', label: 'Succeeded' }, result_code: code });
  assert.equal(needsRestart(done('install_software', 'reboot_required')), true);
  assert.equal(needsRestart(done('install_software', 'installed')), false);
  assert.equal(needsRestart(done('restart', 'reboot_required')), false);
  // Every backend status is behind exactly one of the choices.
  const statuses = [JOB_STATUSES.running, JOB_STATUSES.succeeded, JOB_STATUSES.failed].flatMap((value) => value?.split(',') ?? []);
  assert.deepEqual([...statuses].sort(), [
    'acked', 'cancelled', 'dispatched', 'expired', 'failed', 'queued', 'reboot_pending', 'rejected_by_agent', 'succeeded', 'timed_out',
  ]);
});
