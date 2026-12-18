import assert from 'node:assert/strict';
import test from 'node:test';
import { approvalTone, approverNames, pendingApprovalTitle } from './approvalSummary.ts';

const user = (id: number, display_name: string) => ({ id, username: `user${id}`, display_name });

test('approverNames lists everyone asked to approve', () => {
  assert.equal(approverNames([]), '');
  assert.equal(approverNames([user(1, 'Dana Lee')]), 'Dana Lee');
  assert.equal(approverNames([user(1, 'Dana Lee'), user(2, 'Sam Ortiz')]), 'Dana Lee and Sam Ortiz');
  assert.equal(approverNames([user(1, 'Dana Lee'), user(2, 'Sam Ortiz'), user(3, '')]), 'Dana Lee, Sam Ortiz and user3');
});

test('pendingApprovalTitle names who the draft waits on', () => {
  assert.equal(pendingApprovalTitle({ approvers: [user(1, 'Dana Lee')], can_decide: false }), 'Waiting for approval from Dana Lee');
  assert.equal(pendingApprovalTitle({ approvers: [user(1, 'Dana Lee')], can_decide: true }), 'Waiting for your approval');
  assert.equal(pendingApprovalTitle({ approvers: [], can_decide: false }), 'Waiting for approval');
});

test('approvalTone follows the approval state', () => {
  assert.equal(approvalTone('approved'), 'success');
  assert.equal(approvalTone('pending'), 'warning');
  assert.equal(approvalTone('rejected'), 'danger');
});
