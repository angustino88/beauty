import assert from 'node:assert/strict';
import test from 'node:test';
import { GUIDE_TRACKS, LAB_RULES, findTrack, moduleForPath, tracksFor } from './tracks.ts';
import { nextStep, previousStep, resolvePath, startTour, tourPosition, stepFor } from './tour.ts';
import { EMPTY_PROGRESS, applyTrackAction, finishedModules, isTrackDone, minutesLeft, nextModuleIndex, progressFromServer, summarize, actionsToSync } from './progress.ts';
import type { LabsPermission } from '../auth/permissions.ts';
import { stepAnim } from './mascot.ts';

const member = findTrack('member_v1')!;
const holding = (...codes: LabsPermission[]) => (permission: LabsPermission) => codes.includes(permission);

test('tracks follow permissions, not roles', () => {
  assert.deepEqual(tracksFor(holding('dashboard.read')).map((track) => track.key), ['member_v1']);
  assert.deepEqual(
    tracksFor(holding('dashboard.read', 'lab_operations.manage', 'finance.manage')).map((track) => track.key),
    ['member_v1', 'coord_v1', 'finance_v1'],
  );
  assert.deepEqual(tracksFor(holding()), []);
});

test('every key the backend stores is a valid, unique step key', () => {
  const pattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
  for (const track of GUIDE_TRACKS) {
    const ids = track.modules.map((module) => module.id);
    assert.equal(new Set(ids).size, ids.length, `${track.key} repeats a module id`);
    for (const module of track.modules) {
      assert.match(module.id, pattern);
      assert.ok(module.steps.length > 0, `${module.id} has no steps`);
      assert.ok(resolvePath(module, 0), `${track.key}/${module.id} starts with no page`);
      const stepIds = module.steps.map((step) => step.id);
      assert.equal(new Set(stepIds).size, stepIds.length);
    }
  }
  assert.ok(LAB_RULES.length > 0);
});

test('a tour walks steps across modules and reports finished modules', () => {
  let tour = startTour(member, ['workspace', 'dashboard'])!;
  const total = member.modules[0].steps.length + member.modules[1].steps.length;
  assert.equal(tourPosition(member, tour)?.total, total);
  assert.equal(tourPosition(member, tour)?.isFirst, true);

  const finished: string[] = [];
  for (let walked = 1; walked < total; walked += 1) {
    const advance = nextStep(member, tour);
    if (advance.finishedModuleId) finished.push(advance.finishedModuleId);
    tour = advance.tour!;
  }
  assert.equal(tourPosition(member, tour)?.isLast, true);
  const end = nextStep(member, tour);
  assert.equal(end.tour, null);
  assert.deepEqual([...finished, end.finishedModuleId], ['workspace', 'dashboard']);
});

test('back crosses into the previous module and stops at the first step', () => {
  const start = startTour(member, ['workspace', 'dashboard'])!;
  assert.deepEqual(previousStep(member, start), start);
  const secondModule = { ...start, moduleIndex: 1, stepIndex: 0 };
  assert.deepEqual(previousStep(member, secondModule), {
    ...start,
    moduleIndex: 0,
    stepIndex: member.modules[0].steps.length - 1,
  });
});

test('a step without its own page stays on the module page', () => {
  const booking = member.modules.find((module) => module.id === 'booking')!;
  const rulesIndex = booking.steps.findIndex((step) => step.id === 'rules');
  assert.equal(resolvePath(booking, rulesIndex), '/booking-calendar');
});

test('unknown modules are dropped and an empty tour does not start', () => {
  assert.equal(startTour(member, ['nope']), null);
  assert.deepEqual(startTour(member, ['nope', 'help'])?.moduleIds, ['help']);
});

test('"guide me on this page" finds the first step on the current page', () => {
  const found = moduleForPath([member], '/my-bookings');
  assert.equal(found?.module.id, 'booking');
  assert.equal(found?.module.steps[found.stepIndex].id, 'my-bookings');
  assert.equal(moduleForPath([member], '/nowhere'), null);
});

test('local progress follows the backend rules', () => {
  const now = '2026-12-21T08:00:00Z';
  let progress = applyTrackAction(EMPTY_PROGRESS, { type: 'complete-step', stepKey: 'workspace' }, now);
  progress = applyTrackAction(progress, { type: 'complete-step', stepKey: 'workspace' }, now);
  assert.deepEqual(progress.completedSteps, ['workspace']);
  assert.equal(progress.status, 'in_progress');

  const done = applyTrackAction(progress, { type: 'complete' }, now);
  assert.equal(applyTrackAction(done, { type: 'dismiss' }, now).status, 'completed');
  assert.equal(applyTrackAction(done, { type: 'complete' }, 'later').completedAt, now);

  const acknowledged = applyTrackAction(done, { type: 'acknowledge-rules' }, now);
  const reset = applyTrackAction(acknowledged, { type: 'reset' }, now);
  assert.deepEqual(reset, { ...EMPTY_PROGRESS, rulesAcknowledgedAt: now });
});

test('a track is done when every module and the rules check are done', () => {
  const allModules = { ...EMPTY_PROGRESS, completedSteps: member.modules.map((module) => module.id) };
  assert.equal(finishedModules(member, allModules), member.modules.length);
  assert.equal(isTrackDone(member, allModules), false);
  assert.equal(isTrackDone(member, { ...allModules, rulesAcknowledgedAt: 'x' }), true);
  assert.equal(nextModuleIndex(member, { ...EMPTY_PROGRESS, completedSteps: ['workspace'] }), 1);
});

test('the backend payload is read defensively', () => {
  assert.deepEqual(progressFromServer(null), EMPTY_PROGRESS);
  assert.deepEqual(
    progressFromServer({ status: { value: 'completed' }, completed_steps: ['a', 3], completed_at: '2026-12-21T08:00:00Z' }),
    { status: 'completed', completedSteps: ['a'], rulesAcknowledgedAt: null, completedAt: '2026-12-21T08:00:00Z' },
  );
  assert.equal(progressFromServer({ status: { value: 'weird' } }).status, 'not_started');
});

test('the overview sums every track and points at the next part', () => {
  const coordinator = findTrack('coord_v1')!;
  const progress = {
    member_v1: { ...EMPTY_PROGRESS, completedSteps: ['workspace', 'dashboard'] },
    coord_v1: { ...EMPTY_PROGRESS, status: 'dismissed' as const },
  };
  const summary = summarize([member, coordinator], (key) => progress[key as keyof typeof progress] ?? EMPTY_PROGRESS);
  assert.equal(summary.done, 2);
  assert.equal(summary.total, member.modules.length + coordinator.modules.length);
  assert.equal(summary.next?.module.id, 'booking');
  assert.equal(minutesLeft(member, progress.member_v1), 2);

  const allMember = { ...EMPTY_PROGRESS, completedSteps: member.modules.map((module) => module.id) };
  const skippedOnly = summarize([member, coordinator], (key) => (key === 'member_v1' ? allMember : progress.coord_v1));
  assert.equal(skippedOnly.next?.track.key, 'coord_v1');
  assert.equal(summarize([member], () => allMember).next, null);
});

test('the mascot waves first, points at controls and looks on beside plain cards', () => {
  assert.equal(stepAnim({ isFirst: true, hasTarget: true }), 'wave');
  assert.equal(stepAnim({ isFirst: false, hasTarget: true }), 'point');
  assert.equal(stepAnim({ isFirst: false, hasTarget: false }), 'idle');
});

test('a phone shows the dock variant of a sidebar step', () => {
  const step = { id: 'nav', target: 'nav-main', title: 'Sidebar', body: 'Wide', phone: { target: 'dock-menu', body: 'Narrow' } };
  assert.equal(stepFor(step, false).target, 'nav-main');
  assert.deepEqual([stepFor(step, true).target, stepFor(step, true).title, stepFor(step, true).body], ['dock-menu', 'Sidebar', 'Narrow']);
});

test('browser progress is added to the server copy without undoing anything', () => {
  const server = { ...EMPTY_PROGRESS, status: 'in_progress' as const, completedSteps: ['workspace'] };
  const local = { ...EMPTY_PROGRESS, status: 'dismissed' as const, completedSteps: ['workspace', 'booking'] };
  assert.deepEqual(actionsToSync(local, server), [{ type: 'complete-step', stepKey: 'booking' }]);
  assert.deepEqual(actionsToSync(EMPTY_PROGRESS, server), []);
});
