import test from 'node:test';
import assert from 'node:assert/strict';
import {
  byState,
  changeCounts,
  changeLabel,
  choiceEffect,
  deploymentComputerStatus,
  deploymentName,
  deploymentProgress,
  deploymentStatus,
  deploymentTarget,
  installedVersion,
  isOver,
  jobMark,
  listNames,
  outputTail,
  packageManager,
  upToDate,
  type DeploymentChange,
  type DeploymentCounts,
} from './deploymentModel.ts';
import type { SoftwareChoice, SoftwareJob } from './softwareModel.ts';

const choice = (value: string, label = value) => ({ value, label });
const zip: DeploymentChange = { action: choice('install_software'), package_name: '7zip', title: '7-Zip', version: '24.8.0' };
const putty: DeploymentChange = { action: choice('remove_software'), package_name: 'putty', title: '', version: '' };
const counts = (values: Partial<DeploymentCounts>): DeploymentCounts => ({ running: 0, waiting: 0, failed: 0, cancelled: 0, succeeded: 0, ...values });
const job = (change: DeploymentChange, state: string, extra: Partial<SoftwareJob> = {}): SoftwareJob => ({
  id: `${change.package_name} ${state}`, agent_id: 5, equipment: { id: 1, name: 'PC' }, action: change.action, package_name: change.package_name, version: change.version,
  state: choice(state), waits_for: null, result_code: '', result_detail: '', has_result: false, created_by: null, cancelled_by: null,
  created_at: '2026-12-30T08:00:00Z', completed_at: null, command: null, ...extra,
});

test('a deployment is called after its first change', () => {
  assert.equal(changeLabel(zip), '7-Zip 24.8.0');
  assert.equal(changeLabel(putty), 'Remove putty');
  assert.deepEqual(deploymentName({ changes: [zip] }), { title: '7-Zip 24.8.0', more: '' });
  assert.deepEqual(deploymentName({ changes: [putty, zip, zip] }), { title: 'Remove putty', more: 'and 2 more' });
  assert.equal(deploymentTarget({ equipment: null, computer_count: 12 }), '12 computers');
  assert.equal(deploymentTarget({ equipment: { id: 1, name: 'PC-1' }, computer_count: 1 }), 'PC-1');
});

test('the badge says how it goes, and how many failed at the end', () => {
  const of = (state: string, values: Partial<DeploymentCounts>) => deploymentStatus({ state: choice(state), computer_counts: counts(values) });
  assert.equal(of('running', { running: 1, failed: 1 }).label, 'In progress');
  assert.match(of('running', { running: 1, failed: 1 }).hint, /Failed on 1 computer so far/);
  assert.equal(of('waiting', { waiting: 4 }).label, 'Waiting');
  assert.deepEqual([of('failed', { failed: 2 }).label, of('failed', { failed: 2 }).tone], ['2 failed', 'danger']);
  assert.equal(of('succeeded', { succeeded: 3 }).label, 'Completed');
  assert.equal(of('cancelled', { cancelled: 3 }).label, 'Cancelled');
  assert.deepEqual(['running', 'waiting', 'failed', 'cancelled', 'succeeded'].map((state) => isOver({ state: choice(state) })), [false, false, true, true, true]);
});

test('100 percent means that every computer is done', () => {
  assert.deepEqual(deploymentProgress({ computer_count: 12, computer_counts: counts({ succeeded: 9, failed: 3 }) }), { done: 9, total: 12, percent: 75 });
  assert.equal(deploymentProgress({ computer_count: 300, computer_counts: counts({ succeeded: 299 }) }).percent, 99);
  assert.equal(deploymentProgress({ computer_count: 0, computer_counts: counts({}) }).percent, 0);
  assert.deepEqual(upToDate({ total: 478, outdated: 48 }), { percent: 89, current: 430 });
  assert.deepEqual(upToDate({ total: 0, outdated: 0 }), { percent: 0, current: 0 });
});

test('a waiting computer says what it waits for', () => {
  const row = { state: choice('waiting'), waits_for: choice('computer_in_use'), booking_ends_at: '2026-12-30T15:00:00Z', jobs: [] };
  assert.equal(deploymentComputerStatus(row, () => '15:00').text, 'In use until 15:00');
  assert.match(deploymentComputerStatus({ ...row, booking_ends_at: null }, () => '').text, /^In use\./);
  assert.match(deploymentComputerStatus({ ...row, waits_for: choice('computer_offline') }, () => '').text, /^Offline\./);
  assert.deepEqual(deploymentComputerStatus({ ...row, state: choice('running') }, () => ''), { label: 'Installing', tone: 'info', text: '' });
});

test('computers that failed come first, the others keep their order', () => {
  const rows = ['succeeded', 'waiting', 'failed', 'succeeded', 'running'].map((state, id) => ({ id, state: choice(state) }));
  assert.deepEqual(byState(rows).map((row) => row.id), [2, 4, 1, 0, 3]);
});

test('a job is one symbol; one that was stopped by a person has not failed', () => {
  assert.equal(jobMark(job(zip, 'succeeded')).mark, 'succeeded');
  assert.equal(jobMark(job(zip, 'waiting')).mark, 'waiting');
  const failed = jobMark(job(zip, 'not_completed', { result_detail: 'The installer ended with code 1603.' }));
  assert.deepEqual([failed.mark, failed.text], ['failed', 'The installer ended with code 1603.']);
  assert.equal(jobMark(job(zip, 'not_completed', { cancelled_by: { id: 1, username: 'a', display_name: 'A' } })).mark, 'cancelled');
  assert.equal(jobMark(job(zip, 'not_completed', { result_code: 'rule_changed' })).mark, 'cancelled');
  const command = { id: 'c', status: choice('cancelled'), expires_at: '', acked_at: null, completed_at: null, result_code: '', result_detail: '' };
  assert.equal(jobMark(job(zip, 'not_completed', { command })).mark, 'cancelled');
  assert.equal(jobMark(job(zip, 'not_completed', { command: { ...command, result_code: 'refused_at_signing' } })).mark, 'failed');
});

test('the computers are counted for each package', () => {
  const row = (...jobs: SoftwareJob[]) => ({ state: choice('failed'), waits_for: null, booking_ends_at: null, jobs });
  const computers = [row(job(zip, 'succeeded'), job(putty, 'not_completed')), row(job(zip, 'running')), row()];
  assert.deepEqual(changeCounts(zip, computers), counts({ succeeded: 1, running: 1 }));
  assert.deepEqual(changeCounts(putty, computers), counts({ failed: 1 }));
});

test('a choice is compared with what the computer has', () => {
  const install: SoftwareChoice = { name: 'git', title: 'Git', packageId: 2, action: 'install_software', version: '2.0' };
  assert.equal(choiceEffect(install, undefined), 'install');
  assert.equal(choiceEffect(install, '2.0.0'), 'none');
  assert.equal(choiceEffect(install, '1.0'), 'change');
  assert.equal(choiceEffect({ ...install, action: 'remove_software' }, '1.0'), 'remove');
  assert.equal(choiceEffect({ ...install, action: 'remove_software' }, undefined), 'none');
  assert.equal(installedVersion({ versions: [{ package_id: 2, version: '1.0' }] }, 2), '1.0');
  assert.equal(installedVersion({ versions: [] }, null), undefined);
});

test('who looks after a package is said in a few words', () => {
  const rule = (version: string | null, scope: string, is_paused = false) => ({ version, scope: choice(scope), is_paused });
  assert.equal(packageManager([]).text, 'By hand');
  assert.equal(packageManager([rule(null, 'installed')]).text, 'Always the newest');
  assert.equal(packageManager([rule('1.0', 'selected'), rule(null, 'installed')]).text, 'Always the newest');
  assert.equal(packageManager([rule('1.0', 'selected')]).text, 'Stays on 1.0 on some');
  assert.equal(packageManager([rule('1.0', 'installed', true)]).kind, 'paused');
});

test('long texts are cut to their useful end', () => {
  assert.equal(outputTail('a\nb\nc\n\n', 2), 'b\nc');
  assert.equal(listNames(['A', 'B']), 'A, B');
  assert.equal(listNames(['A', 'B', 'C', 'D', 'E']), 'A, B, C and 2 more');
});
