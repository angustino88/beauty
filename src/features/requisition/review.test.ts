import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAddress, rangeAddress } from './sheet.ts';
import { netSettled, reviewLines, syncWarning, money } from './review.ts';

const item = { id: 1, description: 'Gloves', quantity: 3, unit_price: '0.10', purpose: 'Safety', created_at: '', updated_at: '' };
test('review counts quotes separately and sums in cents', () => {
  const review = reviewLines([item, { ...item, id: 2, unit_price: '0.00' }]);
  assert.equal(money(review.cents), '0.30');
  assert.equal(review.unquoted, 1);
  assert.deepEqual(review.issues, []);
});
test('review reports every invalid field by stable line id', () => {
  const review = reviewLines([{ ...item, quantity: 0, description: ' ', purpose: '', unit_price: '-2' }]);
  assert.deepEqual(review.issues.map(i => i.field), ['description', 'quantity', 'purpose', 'unit_price']);
  assert.ok(review.issues.every(i => i.itemId === 1));
});
test('a clean queue alone does not guarantee a finished edit', () => {
  const idle = { saving: false, failed: 0, offline: false };
  assert.equal(syncWarning(idle, 0, false), '');
  assert.ok(syncWarning(idle, 1, false));
  assert.ok(syncWarning(idle, 0, true));
  assert.ok(syncWarning({ ...idle, failed: 1 }, 0, false));
  assert.match(syncWarning({ ...idle, saving: true, offline: true }, 0, false), /Reconnect/);
});

test('addresses respect filtered bounds and support reversed ranges', () => {
  assert.equal(rangeAddress(parseAddress(' d8:b2 ', 8)!), 'B2:D8');
  for (const address of ['A0', 'A9', 'H1', 'A1:B10', 'A1:']) assert.equal(parseAddress(address, 8), null);
});

test('payment balance handles refunds and incomplete data', () => {
  assert.equal(netSettled([{ amount: '80.00', transaction_type: 'payment' }, { amount: '5.90', transaction_type: 'refund' }]), 7410n);
  assert.equal(netSettled([{ amount: 'bad', transaction_type: 'payment' }]), null);
  assert.equal(money(-75n), '-0.75');
});
