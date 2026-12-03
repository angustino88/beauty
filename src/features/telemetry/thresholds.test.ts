import assert from 'node:assert/strict';
import test from 'node:test';
import { boundsProblem, describeBand, toBoundsBody } from './thresholds.ts';

test('bounds must exist and increase like the server requires', () => {
  assert.equal(boundsProblem({}), 'Set at least one bound.');
  assert.equal(boundsProblem({ warning_high: 30, critical_high: 50 }), null);
  assert.equal(boundsProblem({ critical_low: 5, warning_high: 30 }), null);
  assert.match(boundsProblem({ warning_high: 60, critical_high: 50 }) ?? '', /Critical above must not be lower than warning above/);
  assert.match(boundsProblem({ warning_low: 10, critical_low: 20 }) ?? '', /Warning below/);
});

test('form values become decimal strings, empty bounds are cleared', () => {
  assert.deepEqual(toBoundsBody({ warning_high: 80, critical_high: 95 }, true), {
    relative_to: 'power_capacity', critical_low: null, warning_low: null, warning_high: '80', critical_high: '95',
  });
});

test('bands are summarized compactly', () => {
  assert.equal(describeBand(null, '30.0000', false), '> 30');
  assert.equal(describeBand('5', '95', true), '< 5 % · > 95 %');
  assert.equal(describeBand(null, null, false), '—');
});
