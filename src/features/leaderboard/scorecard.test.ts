import test from 'node:test';
import assert from 'node:assert/strict';
import { BENCH_TARGETS, kpiTone, MEMBER_TARGETS, scoreTone } from './scorecard.ts';

test('kpiTone rates a figure against its target the way the server does', () => {
  assert.equal(kpiTone(0.9, MEMBER_TARGETS.booking_attendance), 'met');
  assert.equal(kpiTone(0.75, MEMBER_TARGETS.booking_attendance), 'near');
  assert.equal(kpiTone(0.74, MEMBER_TARGETS.booking_attendance), 'below');
  assert.equal(kpiTone(null, MEMBER_TARGETS.booking_attendance), 'none');
  assert.equal(kpiTone(0.13, BENCH_TARGETS.reserved_unused_rate), 'near');
  assert.equal(kpiTone(0.58, BENCH_TARGETS.reserved_unused_rate), 'below');
  assert.equal(kpiTone(34, { target: 39, unit: 'hours' }), 'near');
  assert.equal(kpiTone(30, { target: 39, unit: 'hours' }), 'below');
});

test('scoreTone follows the rating bands', () => {
  assert.deepEqual([scoreTone(98), scoreTone(84), scoreTone(67), scoreTone(null)], ['met', 'near', 'below', 'none']);
});
