import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapGoodsReceiptRegisterRow,
  mapOutstandingLine,
  mapRequisitionAuditIntegrity,
  mapRequisitionDocument,
  mapGoodsReceipt,
  mapReceivingSummary,
  shortHash,
  closeReasonLabel,
  isOrderChangeEvidence,
  isEvidenceOf,
  COMPANY_ORDER_EVIDENCE_TYPES,
  CORRECTION_EVIDENCE_TYPES,
  replacementNotes,
} from './receivingMapper.ts';
import { mapRequisitionItem } from './mapper.ts';

test('maps a document with ENU-1 type and receipt relation', () => {
  const doc = mapRequisitionDocument({
    id: 4,
    document_type: { value: 'delivery_note', label: 'Delivery note' },
    name: 'dn.pdf',
    size_bytes: 2048,
    checksum: { algorithm: 'sha256', value: 'a'.repeat(64) },
    receipt: { id: 9, name: 'GRN-000001-01' },
    uploaded_by: { id: 1, username: 'admin', display_name: 'Admin' },
    status: { value: 'active', label: 'Active' },
    download_url: '/api/labs/requisitions/1/documents/4/download',
  });
  assert.equal(doc.document_type, 'delivery_note');
  assert.equal(doc.receipt_number, 'GRN-000001-01');
  assert.equal(doc.uploaded_by?.display_name, 'Admin');
  assert.equal(shortHash(doc.sha256), 'aaaaaaaaaaaa');
  assert.equal(doc.original_filename, 'dn.pdf');
  assert.equal(doc.size, 2048);
  assert.equal(doc.is_voided, false);
});

test('maps receipt lines and serial numbers', () => {
  const receipt = mapGoodsReceipt({
    id: 9,
    receipt_number: 'GRN-000001-01',
    lines: [{
      id: 1, item: { id: 3, name: 'Scope' }, quantity_accepted: 2, quantity_rejected: 1, serial_numbers: ['A', 7],
      discrepancy: { value: 'substitute', label: 'Substitute (different brand/model)' }, received_description: 'Model B',
    }],
    record_fingerprint: 'f'.repeat(64),
    signed_record_count: 1,
    document_ids: [4],
    is_voided: true,
    void_reason: 'Counted twice',
  });
  assert.equal(receipt.lines[0].item_name, 'Scope');
  assert.deepEqual(receipt.lines[0].serial_numbers, ['A']);
  assert.equal(receipt.is_voided, true);
  assert.equal(receipt.lines[0].discrepancy, 'substitute');
  assert.equal(receipt.lines[0].received_description, 'Model B');
  assert.equal(receipt.signed_record_count, 1);
});

test('maps receiving summary pricing choice and integrity result', () => {
  const summary = mapReceivingSummary({ ordered_quantity: 3, accepted_quantity: 1, pricing_status: { value: 'unpriced', label: 'Price not yet known' } });
  assert.equal(summary?.pricing_status, 'unpriced');
  assert.equal(summary?.ordered_quantity, 3);
  assert.equal(mapReceivingSummary(null), undefined);
  assert.equal(mapRequisitionAuditIntegrity({ is_valid: true, event_count: 4 }).is_valid, true);
});

test('outstanding lines and register rows say whether the caller may receive them', () => {
  const line = { id: 7, requisition: { id: 3, name: 'RQN-000003' }, quantity: 2, quantity_outstanding: 2 };
  assert.equal(mapOutstandingLine({ ...line, can_receive: false }).can_receive, false);
  assert.equal(mapOutstandingLine({ ...line, can_receive: true }).can_receive, true);
  // An older API sends no flag: allow, the server still refuses what the caller may not do.
  assert.equal(mapOutstandingLine(line).can_receive, true);
  const row = { id: 9, receipt_number: 'GRN-000003-01', requisition: { id: 3, name: 'RQN-000003' }, lines: [] };
  assert.equal(mapGoodsReceiptRegisterRow({ ...row, can_receive: false }).can_receive, false);
  assert.equal(mapGoodsReceiptRegisterRow(row).can_receive, true);
});

test('order changes accept only active, unlinked supplier or company documents', () => {
  const doc = (document_type: string, extra: Record<string, unknown> = {}) =>
    mapRequisitionDocument({ id: 1, document_type: { value: document_type, label: document_type }, checksum: { algorithm: 'sha256', value: 'a'.repeat(64) }, ...extra });
  assert.equal(isOrderChangeEvidence(doc('supplier_notice')), true);
  assert.equal(isOrderChangeEvidence(doc('invoice')), true);
  assert.equal(isOrderChangeEvidence(doc('delivery_note')), false);
  assert.equal(isOrderChangeEvidence(doc('supplier_notice', { status: { value: 'voided', label: 'Voided' } })), false);
  assert.equal(isOrderChangeEvidence(doc('order_amendment', { receipt: { id: 3, name: 'GRN' } })), false);
});

test('the company order needs its PO; a step back needs a correction record other than the voided document', () => {
  const doc = (id: number, document_type: string) =>
    mapRequisitionDocument({ id, document_type: { value: document_type, label: document_type }, checksum: { algorithm: 'sha256', value: 'a'.repeat(64) } });
  assert.equal(isEvidenceOf(doc(1, 'purchase_order'), COMPANY_ORDER_EVIDENCE_TYPES), true);
  assert.equal(isEvidenceOf(doc(1, 'quotation'), COMPANY_ORDER_EVIDENCE_TYPES), false);
  assert.equal(isEvidenceOf(doc(1, 'correction'), CORRECTION_EVIDENCE_TYPES), true);
  assert.equal(isEvidenceOf(doc(1, 'purchase_order'), CORRECTION_EVIDENCE_TYPES), false);
  assert.equal(isEvidenceOf(doc(1, 'correction'), CORRECTION_EVIDENCE_TYPES, 1), false);
});

test('a replaced line and its replacement name each other; the close reason reads plainly', () => {
  const original = mapRequisitionItem({ id: 1, description: 'Probe P1', quantity: 3, quantity_closed: 2, close_reason: { value: 'discontinued', label: 'Discontinued' }, replaced_by: [2], replaces_id: null });
  const replacement = mapRequisitionItem({ id: 2, description: 'Probe P2', quantity: 2, replaces_id: 1, replaced_by: [] });
  const items = [original, replacement];
  assert.deepEqual(replacementNotes(original, items), { replaces: undefined, replacedBy: ['Probe P2'] });
  assert.deepEqual(replacementNotes(replacement, items), { replaces: 'Probe P1', replacedBy: [] });
  assert.equal(original.close_reason, 'discontinued');
  assert.equal(closeReasonLabel(original.close_reason), 'Discontinued');
  assert.equal(closeReasonLabel(''), '');
});
