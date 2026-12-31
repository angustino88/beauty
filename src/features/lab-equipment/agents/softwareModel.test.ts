import test from 'node:test';
import assert from 'node:assert/strict';
import {
  batchProgress,
  batchRequest,
  catalogProblem,
  choiceHint,
  computerNote,
  installedText,
  isDowngrade,
  isListBehind,
  isReady,
  isSameVersion,
  isWaitingForComputers,
  jobCommand,
  jobProblem,
  jobStatus,
  jobWaitText,
  needsRestart,
  notReadyText,
  parseAgentIds,
  ruleComputerStatus,
  ruleErrors,
  ruleProgress,
  ruleRequest,
  ruleStatus,
  softwareErrorText,
  softwareResult,
  softwareTarget,
  type RuleDraft,
  type SoftwareChoice,
  type SoftwareJob,
} from './softwareModel.ts';

const version = (value: string, extra = {}) => ({ version: value, published_at: null, is_prerelease: false, is_installable: true, ...extra });
const VERSIONS = [
  version('3.0.0-beta', { is_prerelease: true }),
  version('2.1.0', { is_installable: false }),
  version('2.0.0'),
  version('1.0.0'),
];

test('versions are compared as Chocolatey does', () => {
  for (const [left, right] of [['2.0', '2.0.0'], ['2.0.0.0', '2'], ['1.0-RC1', '1.0.0-rc1'], ['1.02', '1.2'], ['1.0+abc', '1.0']]) {
    assert.equal(isSameVersion(left, right), true, `${left} ${right}`);
  }
  for (const [left, right] of [['2.0', '2.0.1'], ['10.0', '1.0'], ['1.0', '1.0-rc1'], ['1.0', undefined]]) {
    assert.equal(isSameVersion(left, right), false, `${left} ${right}`);
  }
  assert.equal(isDowngrade(VERSIONS, '2.0', '1.0.0'), true);
});

test('a downgrade is read from the order of the list, not from the version text', () => {
  assert.equal(isDowngrade(VERSIONS, '2.0.0', '1.0.0'), true);
  assert.equal(isDowngrade(VERSIONS, '1.0.0', '2.0.0'), false);
  assert.equal(isDowngrade(VERSIONS, '0.9', '1.0.0'), false); // the installed version is not in the list
  assert.equal(isDowngrade(VERSIONS, undefined, '1.0.0'), false);
});

const install: SoftwareChoice = { name: 'git', title: 'Git', packageId: 2, action: 'install_software', version: '2.0.0' };
const removal: SoftwareChoice = { ...install, action: 'remove_software' };
const on = (agent: number, installed: string) => ({ agent_id: agent, version: installed, has_update: false });

test('the request carries a version only for an installation, and a reason only with an override', () => {
  assert.deepEqual(batchRequest({ agentIds: [5, 6], choices: [install, { ...removal, name: 'old' }], override: false, reason: 'x' }), {
    agent_ids: [5, 6],
    changes: [{ action: 'install_software', package_name: 'git', version: '2.0.0' }, { action: 'remove_software', package_name: 'old' }],
  });
  assert.deepEqual(batchRequest({ agentIds: [5], choices: [removal], override: true, reason: ' Asked by the user ' }), {
    agent_ids: [5], changes: [{ action: 'remove_software', package_name: 'git' }], is_booking_override: true, reason: 'Asked by the user',
  });
});

test('computers in the address are read as positive numbers, each once and at most 50', () => {
  assert.deepEqual(parseAgentIds('55,56,55,x,-1,0,1.5,'), [55, 56]);
  assert.deepEqual(parseAgentIds(null), []);
  assert.equal(parseAgentIds(Array.from({ length: 60 }, (_, index) => index + 1).join(',')).length, 50);
});

test('what the computers have is said once for all, or for how many', () => {
  assert.equal(installedText([], 3), '');
  assert.equal(installedText([on(1, '2.0')], 1), '2.0');
  assert.equal(installedText([on(1, '2.0'), on(2, '2.0')], 3), '2.0 on 2 of 3');
  assert.equal(installedText([on(1, '1.0'), on(2, '2.0')], 2), '2 versions');
  assert.equal(choiceHint(install, [on(1, '2.0')], 1), 'Already installed in this version.');
  assert.match(choiceHint(install, [on(1, '2.0'), on(2, '1.0')], 3), /on 1 of 3/);
  assert.equal(choiceHint(install, [on(1, '1.0')], 1), '');
  assert.match(choiceHint(removal, [on(1, '1.0')], 2), /1 of 2/);
  assert.equal(choiceHint(removal, [on(1, '1.0')], 1), '');
  assert.equal(choiceHint(removal, [], 0), '');
});

test('a computer is left out only when it cannot install; an offline one gets its chance', () => {
  const health = { value: 'online', label: 'Online' };
  const computer = { health, reported_at: '2026-12-30T08:00:00Z', not_ready_reason: null };
  assert.equal(isReady(computer), true);
  assert.equal(computerNote(computer), null);
  const offline = { ...computer, health: { value: 'offline', label: 'Offline' } };
  assert.equal(isReady(offline), true);
  assert.deepEqual(computerNote(offline)?.isLeftOut, false);
  for (const blocked of [{ ...computer, reported_at: null }, { ...offline, not_ready_reason: { value: 'x', label: 'Chocolatey is missing' } }]) {
    assert.equal(isReady(blocked), false);
    assert.equal(computerNote(blocked)?.isLeftOut, true);
  }
});

test('a job shows its command, or why it has none', () => {
  const choice = (value: string) => ({ value, label: value });
  const job: SoftwareJob = {
    id: 'j', agent_id: 5, equipment: { id: 1, name: 'PC' }, action: choice('install_software'), package_name: 'git', version: '2.0.0',
    state: choice('waiting'), waits_for: null, result_code: '', result_detail: '', has_result: false, created_by: null, cancelled_by: null,
    created_at: '2026-12-30T08:00:00Z', completed_at: null, command: null,
  };
  assert.equal(jobCommand(job), null);
  assert.equal(jobStatus(job).label, 'Waiting');
  const skipped = { ...job, state: choice('not_completed'), result_detail: 'Someone is using it.' };
  assert.equal(jobStatus(skipped).label, 'Not started');
  assert.equal(jobProblem(skipped), 'Someone is using it.');
  const cancelled = { ...skipped, result_detail: '', cancelled_by: { id: 1, username: 'a', display_name: 'A' } };
  assert.equal(jobStatus(cancelled).label, 'Cancelled');
  assert.equal(jobProblem(cancelled), '');
  const command = { id: 'c', status: choice('failed'), expires_at: '', acked_at: null, completed_at: null, result_code: 'x', result_detail: 'Exit code 1.' };
  const failed = { ...job, state: choice('not_completed'), command };
  assert.equal(jobStatus(failed).label, 'failed');
  assert.equal(jobProblem(failed), 'Exit code 1.');
  assert.deepEqual(jobCommand(failed)?.params, { package_name: 'git', version: '2.0.0' });
  assert.equal(jobProblem({ ...failed, state: choice('succeeded') }), '');
});

test('a waiting job says what it waits for, also when an earlier command was never collected', () => {
  const choice = (value: string) => ({ value, label: value });
  const waiting = (reason: string | null) => ({ state: choice('waiting'), waits_for: reason ? choice(reason) : null });
  assert.equal(jobWaitText(waiting('computer_offline')), 'Offline. It starts when the computer is back.');
  assert.equal(jobWaitText(waiting('something_new')), 'something_new.');
  assert.equal(jobWaitText(waiting(null)), '');
  assert.equal(jobWaitText({ ...waiting('computer_offline'), state: choice('running') }), '');
  const job: SoftwareJob = {
    id: 'j', agent_id: 5, equipment: { id: 1, name: 'PC' }, action: choice('install_software'), package_name: 'git', version: '2.0.0',
    ...waiting('computer_offline'), result_code: '', result_detail: '', has_result: false, created_by: null, cancelled_by: null,
    created_at: '2026-12-30T08:00:00Z', completed_at: null,
    command: { id: 'c', status: choice('expired'), expires_at: '', acked_at: null, completed_at: null, result_code: 'expired', result_detail: '' },
  };
  assert.equal(jobStatus(job).label, 'Waiting');
  assert.equal(isWaitingForComputers([waiting('computer_in_use'), { state: choice('succeeded'), waits_for: null }]), true);
  assert.equal(isWaitingForComputers([waiting('computer_in_use'), waiting(null)]), false);
  assert.equal(isWaitingForComputers([{ state: choice('succeeded'), waits_for: null }]), false);
});

test('a rule shows first what needs a person', () => {
  const choice = (value: string) => ({ value, label: value });
  const counts = { current: 0, updating: 0, waiting: 0, failed: 0 };
  const rule = (values: Partial<typeof counts>, extra = {}) => ({ is_paused: false, problem: null, computer_counts: { ...counts, ...values }, ...extra });
  assert.equal(ruleStatus(rule({ failed: 2, updating: 1 })).label, '2 failed');
  assert.equal(ruleStatus(rule({ failed: 2 }, { problem: choice('version_not_offered') })).label, 'Needs attention');
  assert.equal(ruleStatus(rule({ failed: 2 }, { problem: choice('version_not_offered'), is_paused: true })).label, 'Paused');
  assert.equal(ruleStatus(rule({ updating: 1, waiting: 3 })).label, 'Updating');
  assert.equal(ruleStatus(rule({ waiting: 3 })).label, 'Waiting');
  assert.equal(ruleStatus(rule({ current: 3 })).label, 'Up to date');
  assert.deepEqual(ruleProgress({ ...counts, current: 2, waiting: 1 }), { total: 3, percent: 66, text: '2 of 3 up to date' });
  assert.equal(ruleProgress(counts).text, 'No computer has it');
});

test('a computer of a rule says why it does not have the version yet', () => {
  const choice = (value: string) => ({ value, label: value });
  const computer = (state: string, waits: string | null = null, detail = '') => ({ state: choice(state), waits_for: waits ? choice(waits) : null, detail });
  assert.equal(ruleComputerStatus(computer('failed', null, 'Exit code 1.')).text, 'Exit code 1.');
  assert.equal(ruleComputerStatus(computer('waiting', 'test_computers')).text, 'The test computers get this version first.');
  assert.equal(ruleComputerStatus(computer('waiting')).text, 'It starts within a few minutes.');
  assert.equal(ruleComputerStatus(computer('waiting', 'something_new')).text, 'something_new.');
  assert.equal(ruleComputerStatus(computer('waiting', 'service_stopped')).text, 'The Lab Mango service on this computer is not running. It is updated when the service is back.');
  assert.equal(ruleComputerStatus({ ...computer('failed'), detail: null }).text, '');
  assert.equal(ruleComputerStatus(computer('current')).text, '');
});

test('a rule request holds only what counts for the chosen kind of rule', () => {
  const draft: RuleDraft = {
    package: { name: 'git', title: 'Git', packageId: 3 }, isFixed: false, version: '2.40.0', isSelected: false, agentIds: [5, 6], hasTest: true, testIds: [5],
  };
  assert.deepEqual(ruleRequest(draft, null), { package_name: 'git', scope: 'installed', test_agent_ids: [5] });
  assert.deepEqual(ruleRequest({ ...draft, isFixed: true, isSelected: true }, 'r-1'), {
    package_name: 'git', scope: 'selected', version: '2.40.0', agent_ids: [5, 6], replaces_id: 'r-1',
  });
  assert.deepEqual(ruleErrors(draft), {});
  assert.deepEqual(Object.keys(ruleErrors({ ...draft, package: null, isFixed: true, version: '', isSelected: true, agentIds: [] })), ['package', 'version', 'agentIds']);
  assert.ok(ruleErrors({ ...draft, testIds: [] }).testIds);
  assert.ok(ruleErrors({ ...draft, isSelected: true, testIds: [7] }).testIds);
  assert.deepEqual(ruleErrors({ ...draft, isSelected: true }), {});
});

test('progress counts every job that has ended', () => {
  assert.deepEqual(batchProgress({ waiting: 1, running: 1, succeeded: 3, not_completed: 1 }), { total: 6, done: 4, percent: 66, isOver: false });
  assert.deepEqual(batchProgress({ waiting: 0, running: 0, succeeded: 2, not_completed: 1 }), { total: 3, done: 3, percent: 100, isOver: true });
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

test('labels and the restart note', () => {
  assert.equal(softwareTarget({ params: { package_name: 'git', version: '2.0.0' } }), 'git 2.0.0');
  assert.equal(softwareTarget({ params: { package_name: 'git' } }), 'git');
  const done = (action: string, code: string) => ({ action: { value: action, label: action }, status: { value: 'succeeded', label: 'Succeeded' }, result_code: code });
  assert.equal(needsRestart(done('install_software', 'reboot_required')), true);
  assert.equal(needsRestart(done('install_software', 'installed')), false);
  assert.equal(needsRestart(done('restart', 'reboot_required')), false);
});
