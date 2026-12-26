import assert from 'node:assert/strict';
import test from 'node:test';
import { BENCH_ACTIVITY_META, benchActivityTone } from './statusTone.ts';

test('maintaining is shown as a Downtime state with its own tone and label', () => {
  assert.equal(BENCH_ACTIVITY_META.maintaining.label, 'Maintenance');
  assert.match(BENCH_ACTIVITY_META.maintaining.meaning, /Downtime/);
  assert.equal(benchActivityTone('maintaining'), 'info');
  assert.equal(benchActivityTone('maintenance'), 'info');
});

test('the activity states an agent reports keep their colour language', () => {
  assert.equal(benchActivityTone('free'), 'success');
  assert.equal(benchActivityTone('active'), 'danger');
  assert.equal(benchActivityTone('inactive'), 'warning');
  assert.equal(benchActivityTone('offline'), 'neutral');
});
