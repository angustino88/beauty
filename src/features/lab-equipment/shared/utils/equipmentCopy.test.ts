import assert from 'node:assert/strict';
import test from 'node:test';
import dayjs from 'dayjs';
import { equipmentCopyValues, prefillFormValues } from './equipmentCopy.ts';

const SOURCE = {
  id: 201, image: 'https://x/y.png', sku: 'CMP-1', serial_number: 'SN-1', log_label: 'LOG-1',
  mac_address: '00:1A:2B:3C:4D:5E', hostname: 'pc-1',
  name: 'Scope', kind_id: 10, owner_id: 7, weight_kg: 4.5, details: 'Handle with care',
};

test('a copy keeps what describes the unit and drops what identifies it', () => {
  assert.deepEqual(equipmentCopyValues(SOURCE), {
    name: 'Scope', kind_id: 10, owner_id: 7, weight_kg: 4.5, details: 'Handle with care',
  });
  assert.equal(SOURCE.sku, 'CMP-1');
});

test('a copy drops an owner the form no longer offers', () => {
  assert.equal(equipmentCopyValues(SOURCE, new Set([7])).owner_id, 7);
  assert.equal(equipmentCopyValues(SOURCE, new Set([8])).owner_id, undefined);
});

test('a prefill leaves unnamed fields alone and empties named fields without a value', () => {
  const values = prefillFormValues(
    [
      { name: 'sku', type: 'text' },
      { name: 'name', type: 'text' },
      { name: 'type_id', type: 'select' },
      { name: 'warranty_end_date', type: 'date' },
      { name: 'interfaces_ids', type: 'multi-select' },
      { name: 'image', type: 'image' },
    ],
    { name: 'Scope', type_id: undefined, warranty_end_date: '2027-03-01', interfaces_ids: [1, 2], image: 'x' },
  );
  assert.equal('sku' in values, false);
  assert.equal('image' in values, false);
  assert.equal('type_id' in values, true);
  assert.equal(values.type_id, undefined);
  assert.equal(values.name, 'Scope');
  assert.deepEqual(values.interfaces_ids, [1, 2]);
  assert.equal(dayjs(values.warranty_end_date as string).format('YYYY-MM-DD'), '2027-03-01');
});
