import test from 'node:test';
import assert from 'node:assert/strict';
import { lastAuditTone, toLastAudit } from './lastAudit.ts';

test('toLastAudit reads the API shape and rejects missing data', () => {
  assert.deepEqual(toLastAudit({ audited_at: '2026-12-01T10:00:00Z', result: { value: 'FAIL', label: 'Fail' } }), {
    auditedAt: '2026-12-01T10:00:00Z',
    result: 'FAIL',
    label: 'Fail',
  });
  assert.equal(toLastAudit({ audited_at: '2026-12-01T10:00:00Z', result: 'not_assessed' })?.label, 'Not assessed');
  assert.equal(toLastAudit(null), null);
  assert.equal(toLastAudit({ result: { value: 'PASS' } }), null);
});

test('lastAuditTone colours issues red and passes green', () => {
  assert.equal(lastAuditTone('PASS'), 'success');
  assert.equal(lastAuditTone('MISSING'), 'danger');
  assert.equal(lastAuditTone('NOT_ASSESSED'), 'warning');
  assert.equal(lastAuditTone(''), 'neutral');
});
