import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calibrationPlanLabel,
  initialNextDue,
  nextDueAfterChange,
  calibrationPlanOptions,
  planFields,
  planValueOf,
  proposedNextDue,
} from './calibrationPlan.ts';

test('plan value round-trips the two equipment fields', () => {
  assert.equal(planValueOf(false, null), 'none');
  assert.equal(planValueOf(true, null), 'when_needed');
  assert.equal(planValueOf(true, 12), '12');
  assert.equal(planValueOf(false, 12), 'none');
  assert.deepEqual(planFields('none'), { is_calibration_required: false, calibration_interval_months: null });
  assert.deepEqual(planFields('when_needed'), { is_calibration_required: true, calibration_interval_months: null });
  assert.deepEqual(planFields('24'), { is_calibration_required: true, calibration_interval_months: 24 });
  assert.equal(planFields(undefined), null);
  assert.equal(planFields('0'), null);
  assert.equal(planFields('121'), null);
});

test('plan labels read as plain phrases', () => {
  assert.equal(calibrationPlanLabel(false, null), 'Not required');
  assert.equal(calibrationPlanLabel(true, null), 'When needed');
  assert.equal(calibrationPlanLabel(true, 12), 'Every year');
  assert.equal(calibrationPlanLabel(true, 24), 'Every 2 years');
  assert.equal(calibrationPlanLabel(true, 6), 'Every 6 months');
});

test('a stored interval outside the standard list stays selectable', () => {
  const values = calibrationPlanOptions(18).map((option) => option.value);
  assert.deepEqual(values, ['none', 'when_needed', '3', '6', '12', '18', '24', '36', '60']);
  assert.equal(calibrationPlanOptions(12).length, 8);
});

test('next due is the service date plus the interval, clamped to the month end', () => {
  const next = proposedNextDue(new Date(2026, 0, 31, 9, 0), 1);
  assert.deepEqual([next?.getFullYear(), next?.getMonth(), next?.getDate()], [2026, 1, 28]);
  const yearly = proposedNextDue(new Date(2026, 4, 15, 9, 0), 12);
  assert.deepEqual([yearly?.getFullYear(), yearly?.getMonth(), yearly?.getDate()], [2027, 4, 15]);
  assert.equal(proposedNextDue(new Date(2026, 4, 15), null), null);
});

test('a calibration starts with the proposed date; other work and no plan start empty', () => {
  const done = new Date(2026, 11, 19, 9, 0);
  assert.equal(initialNextDue('calibration', done, 12)?.getFullYear(), 2027);
  assert.equal(initialNextDue('inspection', done, 12), null);
  assert.equal(initialNextDue('calibration', done, null), null);
});

test('the proposal follows the done date until the person sets next due', () => {
  const base = { touched: false, kind: 'calibration', months: 6 };
  const moved = nextDueAfterChange({ ...base, changed: ['performed_at'], performedAt: new Date(2026, 0, 10) });
  assert.equal(moved.action, 'set');
  assert.equal(moved.action === 'set' ? moved.value?.getMonth() : -1, 6);
  assert.deepEqual(nextDueAfterChange({ ...base, changed: ['next_due_at'], performedAt: new Date() }), { action: 'touch' });
  assert.deepEqual(
    nextDueAfterChange({ ...base, touched: true, changed: ['performed_at'], performedAt: new Date() }),
    { action: 'keep' },
  );
  assert.deepEqual(nextDueAfterChange({ ...base, changed: ['vendor'], performedAt: new Date() }), { action: 'keep' });
  assert.deepEqual(
    nextDueAfterChange({ ...base, kind: 'maintenance', changed: ['kind'], performedAt: new Date() }),
    { action: 'set', value: null },
  );
});
