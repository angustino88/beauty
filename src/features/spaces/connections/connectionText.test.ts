import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONNECTION_FAMILIES, CONNECTION_TYPE_OPTIONS, benchBadge, connectedUnitsText, placeLabel, portsLabel, unitLabel, whereabouts } from './connectionText.ts';

const wire = (source: number, target: number, label: string) => ({ source: { id: source }, target: { id: target }, connection_type: { label } });
const code = (id: number) => `U-${id}`;

test('names every unit that a move disconnects, once, with its types', () => {
  const rows = [wire(1, 2, 'USB'), wire(3, 1, 'Power'), wire(1, 3, 'CAN'), wire(3, 1, 'Power'), wire(4, 5, 'USB')];
  assert.equal(connectedUnitsText(1, rows, code), 'U-2 (USB) and U-3 (Power, CAN)');
  assert.equal(connectedUnitsText(9, rows, code), '');
});

test('cuts a long list with a count', () => {
  const rows = [2, 3, 4, 5, 6, 7].map((id) => wire(1, id, 'USB'));
  assert.equal(connectedUnitsText(1, rows, code, 2), 'U-2 (USB), U-3 (USB) and 4 more');
});

test('ports say which side they belong to', () => {
  assert.equal(portsLabel({ source_port: 'Output 2', target_port: 'VBAT' }), 'Output 2 → VBAT');
  assert.equal(portsLabel({ source_port: '', target_port: 'VBAT' }), 'To VBAT');
  assert.equal(portsLabel({ source_port: '', target_port: '' }), '');
});

test('labels fall back to what is known', () => {
  assert.equal(unitLabel({ sku: 'PSU-5', name: 'DC supply' }), 'PSU-5 · DC supply');
  assert.equal(unitLabel({ sku: 'PSU-5', name: 'PSU-5' }), 'PSU-5');
  assert.equal(placeLabel({ bench: null, station: null, room: { name: 'Lab 1' } }), 'Lab 1');
  assert.equal(placeLabel(null), 'Place not known');
});

test('a shared unit says where it stands once, and names the other benches', () => {
  const at = (id: number, name: string) => ({ id, name });
  const shared = { placement: { bench: at(2, 'BN-002') }, other_benches: [at(2, 'BN-002'), at(3, 'BN-003')] };
  assert.equal(benchBadge(shared, 1), 'At BN-002');
  assert.equal(whereabouts(shared, 1), 'Stands at BN-002, also used by BN-003');
  assert.equal(benchBadge(shared, 2), 'Also used by BN-003');
  assert.equal(benchBadge({ placement: { bench: at(1, 'BN-001') }, other_benches: [] }, 1), '');
});

test('every connection type is in one family, and only "Other" is in the last one', () => {
  assert.deepEqual(CONNECTION_FAMILIES.flatMap(({ options }) => options), CONNECTION_TYPE_OPTIONS);
  assert.deepEqual(CONNECTION_FAMILIES.at(-1)?.options.map(({ value }) => value), ['other']);
});
