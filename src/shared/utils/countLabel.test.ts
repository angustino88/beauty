import assert from 'node:assert/strict';
import test from 'node:test';
import { countLabel, documentNumber } from './countLabel.ts';

test('countLabel picks the singular for one and the plural otherwise', () => {
  assert.equal(countLabel(1, 'requisition'), '1 requisition');
  assert.equal(countLabel(0, 'requisition'), '0 requisitions');
  assert.equal(countLabel(1204, 'entry', 'entries'), '1,204 entries');
});

test('documentNumber keeps only the number of a display name', () => {
  assert.equal(documentNumber('RQN-000002 · Eddie Editor'), 'RQN-000002');
  assert.equal(documentNumber('RQN-000003'), 'RQN-000003');
});
