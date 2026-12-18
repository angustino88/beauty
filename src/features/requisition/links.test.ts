import assert from 'node:assert/strict';
import test from 'node:test';
import { goodsReceiptLink, requisitionLink } from './links.ts';

test('goodsReceiptLink opens the goods receipts view on one receipt', () => {
  assert.equal(goodsReceiptLink('GRN-000002-01'), '/receiving?view=receipts&grn=GRN-000002-01');
});

test('requisitionLink opens one requisition', () => {
  assert.equal(requisitionLink(2), '/requisitions?open=2');
});
