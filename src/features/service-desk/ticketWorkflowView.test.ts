import assert from 'node:assert/strict';
import test from 'node:test';
import { describeBulkResult, impactSavedMessage, outageCandidates, unfinishedWork } from './ticketWorkflowView.ts';

const pc = { id: '1', name: 'PC 1', type: 'equipment' };

test('resolving lists open outages and unchecked steps', () => {
  const ticket = {
    outages: [{ is_open: true, resource: pc }, { is_open: false, resource: { ...pc, name: 'PC 2' } }],
    checklist_items: [{ is_done: true }, { is_done: false }],
  } as unknown as Parameters<typeof unfinishedWork>[0];
  assert.deepEqual(unfinishedWork(ticket), [
    'PC 1 is still out of service and its repair is not verified.',
    '1 checklist step is not done.',
  ]);
  assert.deepEqual(unfinishedWork({}), []);
});

test('the toast names a priority only when it changed', () => {
  assert.equal(impactSavedMessage('Impact', { name: 'Low' }, { name: 'High' }), 'Impact updated. Priority is now High');
  assert.equal(impactSavedMessage('Urgency', { name: 'Low' }, { name: 'Low' }), 'Urgency updated');
});

test('licenses, unlinked and already stopped resources cannot be taken out of service', () => {
  const links = [
    { is_active: true, resource: pc },
    { is_active: true, resource: { ...pc, id: '2' } },
    { is_active: false, resource: { ...pc, id: '3' } },
    { is_active: true, resource: { ...pc, id: '4', type: 'license' } },
  ];
  assert.deepEqual(outageCandidates(links, [{ is_open: true, resource: { id: '2', type: 'equipment' } }]), [pc]);
});

test('a partly refused bulk change names the tickets that did not change', () => {
  const selected = [{ id: 1, key: 'SUP-1' }, { id: 2, key: 'SUP-2' }];
  const result = describeBulkResult(
    { applied_count: 1, results: [{ id: 1, is_applied: true, error: null }, { id: 2, is_applied: false, error: { message: 'Not allowed.' } }] },
    selected,
  );
  assert.deepEqual(result, { title: '1 ticket changed, 1 not changed', description: 'SUP-2: Not allowed.', failed: [selected[1]] });
});
