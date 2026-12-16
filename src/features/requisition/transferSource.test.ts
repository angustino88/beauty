import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transferSourcePayload, transferSourceTag, transferSourceValue, unitOptions } from './transferSource.ts';

const units = [{ id: 1, name: 'EDS', groups: [{ id: 7, name: 'EDS1' }] }, { id: 2, name: 'ADAS', groups: [] }];

test('a transfer source round-trips through one combobox value', () => {
  assert.equal(transferSourceValue({ source_department: { id: 1, name: 'EDS' }, source_group: { id: 7, name: 'EDS1' } }), 'group:7');
  assert.equal(transferSourceValue({ source_user: { id: 3, username: 'nam', display_name: 'Nam' } }), 'user:3');
  assert.equal(transferSourceValue({ source_name: 'Partner: lab' }), 'name:Partner: lab');
  assert.equal(transferSourceValue({}), undefined);
  assert.deepEqual(transferSourcePayload('group:7', units), { source_department_id: 1, source_group_id: 7, source_user_id: null, source_name: '' });
  assert.deepEqual(transferSourcePayload('user:3', units), { source_department_id: null, source_group_id: null, source_user_id: 3, source_name: '' });
  assert.deepEqual(transferSourcePayload('name: Partner: lab ', units), { source_department_id: null, source_group_id: null, source_user_id: null, source_name: 'Partner: lab' });
  assert.deepEqual(transferSourcePayload(undefined, units).source_name, '');
});

test('department and group options follow the typed text', () => {
  assert.deepEqual(unitOptions(units, 'eds1').map((o) => o.label), ['EDS · EDS1']);
  assert.deepEqual(unitOptions(units, '').map((o) => o.value), ['dept:1', 'group:7', 'dept:2']);
});

test('the source tag says when a transfer comes from outside Lab Mango or from a user', () => {
  assert.equal(transferSourceTag({ source_name: 'Partner lab' }), 'External');
  assert.equal(transferSourceTag({ source_user: { id: 3, username: 'nam', display_name: 'Nam' } }), 'Lab Mango user');
  assert.equal(transferSourceTag({ source_department: { id: 1, name: 'EDS' } }), null);
  assert.equal(transferSourceTag({}), null);
});
