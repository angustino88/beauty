import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_LINE, lineMatches, lineProblem, outstandingOf, receiptSummary } from './receiptLines.ts';

test('outstandingOf uses the server value and otherwise ordered − accepted − closed', () => {
  assert.equal(outstandingOf({ quantity: 10, quantity_outstanding: 4 }), 4);
  assert.equal(outstandingOf({ quantity: 10, quantity_accepted: 3, quantity_closed: 2 }), 5);
  assert.equal(outstandingOf({ quantity: 2, quantity_accepted: 3 }), 0);
});

test('lineProblem flags too many units, an undescribed deviation and extra serial numbers', () => {
  assert.equal(lineProblem(2, { ...EMPTY_LINE, accepted: 3 }), 'Only 2 still expected');
  assert.equal(lineProblem(2, { ...EMPTY_LINE, rejected: 1, discrepancy: 'damaged' }), 'Describe what arrived');
  assert.equal(lineProblem(2, { ...EMPTY_LINE, rejected: 1, discrepancy: 'damaged', notes: 'Box crushed' }), null);
  assert.equal(lineProblem(5, { ...EMPTY_LINE, accepted: 1, serials: ['A', 'B'] }), '2 serial numbers for 1 accepted');
  assert.equal(lineProblem(2, { ...EMPTY_LINE, accepted: 2 }), null);
});

test('receiptSummary counts entered lines and units', () => {
  assert.deepEqual(
    receiptSummary([{ ...EMPTY_LINE, accepted: 3 }, EMPTY_LINE, { ...EMPTY_LINE, accepted: 1, rejected: 2 }]),
    { lines: 2, accepted: 4, rejected: 2 },
  );
});

test('lineMatches searches text and the line number', () => {
  const item = { description: 'Nitrile gloves, M', purpose: 'Cell culture', notes: '' };
  assert.equal(lineMatches(item, 12, 'gloves'), true);
  assert.equal(lineMatches(item, 12, 'culture'), true);
  assert.equal(lineMatches(item, 12, '#12'), true);
  assert.equal(lineMatches(item, 12, 'culture gloves'), true);
  assert.equal(lineMatches(item, 12, 'pipette'), false);
  assert.equal(lineMatches(item, 12, 'gloves pipette'), false);
});
