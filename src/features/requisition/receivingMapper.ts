/**
 * Wire → UI mappers for goods receipts (GRN), evidence documents and the requisition audit trail.
 * The API wraps enums as `{value, label}` (ENU-1) and relations as `{id, name}`; the UI keeps flat fields.
 */
import type {
  IChoice,
  IRequisitionAuditEvent,
  IRequisitionAuditIntegrity,
  IRequisitionDocument,
  IGoodsReceipt,
  IGoodsReceiptLine,
  IRequisitionReceivingSummary,
  IUserRef,
  PricingStatus,
  RequisitionDocumentType,
  ReceiptDiscrepancy,
  SourcingChannel,
  IGoodsReceiptRegisterResponse,
  IGoodsReceiptRegisterRow,
} from './types';

type Raw = Record<string, unknown>;

const asRecord = (raw: unknown): Raw => (raw && typeof raw === 'object' ? (raw as Raw) : {});
const str = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);
const num = (value: unknown, fallback = 0): number => (typeof value === 'number' ? value : fallback);
const nullableStr = (value: unknown): string | null => (typeof value === 'string' ? value : null);

export function mapChoice(raw: unknown): IChoice | null {
  if (typeof raw === 'string') return { value: raw, label: raw };
  const record = asRecord(raw);
  if (typeof record.value !== 'string') return null;
  return { value: record.value, label: str(record.label, record.value) };
}

export function mapUserRef(raw: unknown): IUserRef | null {
  const record = asRecord(raw);
  if (typeof record.id !== 'number') return null;
  return { id: record.id, name: str(record.name, `User ${record.id}`) };
}

export function mapReceivingSummary(raw: unknown): IRequisitionReceivingSummary | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Raw;
  const pricing = mapChoice(r.pricing_status) ?? { value: 'unpriced', label: 'Price not yet known' };
  return {
    ordered_quantity: num(r.ordered_quantity),
    accepted_quantity: num(r.accepted_quantity),
    rejected_quantity: num(r.rejected_quantity),
    outstanding_quantity: num(r.outstanding_quantity),
    allocated_quantity: num(r.allocated_quantity),
    active_receipt_count: num(r.active_receipt_count),
    voided_receipt_count: num(r.voided_receipt_count),
    active_document_count: num(r.active_document_count),
    pricing_status: pricing.value as PricingStatus,
    pricing_status_label: pricing.label,
  };
}

export function mapRequisitionDocument(raw: unknown): IRequisitionDocument {
  const r = asRecord(raw);
  const type = mapChoice(r.document_type) ?? { value: 'other', label: 'Other' };
  const receipt = asRecord(r.receipt);
  return {
    id: num(r.id),
    document_type: type.value as RequisitionDocumentType,
    document_type_label: type.label,
    reference_number: str(r.reference_number),
    document_date: nullableStr(r.document_date),
    description: str(r.description),
    original_filename: str(r.original_filename),
    content_type: str(r.content_type),
    size: num(r.size),
    sha256: str(r.sha256),
    receipt_id: typeof receipt.id === 'number' ? receipt.id : null,
    receipt_number: typeof receipt.name === 'string' ? receipt.name : null,
    uploaded_by: mapUserRef(r.uploaded_by),
    uploaded_at: str(r.uploaded_at),
    is_voided: r.is_voided === true,
    voided_at: nullableStr(r.voided_at),
    voided_by: mapUserRef(r.voided_by),
    void_reason: str(r.void_reason),
    download_url: str(r.download_url),
  };
}

function mapReceiptLine(raw: unknown): IGoodsReceiptLine {
  const r = asRecord(raw);
  const item = asRecord(r.item);
  return {
    id: num(r.id),
    item_id: num(item.id),
    item_name: str(item.name),
    quantity_accepted: num(r.quantity_accepted),
    quantity_rejected: num(r.quantity_rejected),
    serial_numbers: Array.isArray(r.serial_numbers) ? r.serial_numbers.filter((s): s is string => typeof s === 'string') : [],
    condition_notes: str(r.condition_notes),
    discrepancy: (mapChoice(r.discrepancy)?.value ?? 'none') as ReceiptDiscrepancy,
    discrepancy_label: mapChoice(r.discrepancy)?.label ?? 'As ordered',
    received_description: str(r.received_description),
  };
}

export function mapGoodsReceipt(raw: unknown): IGoodsReceipt {
  const r = asRecord(raw);
  return {
    id: num(r.id),
    receipt_number: str(r.receipt_number),
    sequence: num(r.sequence),
    received_at: str(r.received_at),
    received_by_name: str(r.received_by_name),
    carrier: str(r.carrier),
    delivery_note_number: str(r.delivery_note_number),
    notes: str(r.notes),
    recorded_by: mapUserRef(r.recorded_by),
    recorded_at: str(r.recorded_at),
    is_voided: r.is_voided === true,
    voided_at: nullableStr(r.voided_at),
    voided_by: mapUserRef(r.voided_by),
    void_reason: str(r.void_reason),
    lines: Array.isArray(r.lines) ? r.lines.map(mapReceiptLine) : [],
    document_ids: Array.isArray(r.document_ids) ? r.document_ids.filter((id): id is number => typeof id === 'number') : [],
    record_fingerprint: str(r.record_fingerprint),
    signed_record_count: num(r.signed_record_count),
    record_url: str(r.record_url),
  };
}

export function mapGoodsReceiptRegisterRow(raw: unknown): IGoodsReceiptRegisterRow {
  const requisition = asRecord(asRecord(raw).requisition);
  return { ...mapGoodsReceipt(raw), requisition: { id: num(requisition.id), name: str(requisition.name) } };
}

/** `{data: [...], meta: {pagination: {count, ...}}}` from GET /api/labs/goods-receipts. */
export function mapGoodsReceiptRegisterResponse(raw: unknown): IGoodsReceiptRegisterResponse {
  const envelope = asRecord(raw);
  const pagination = asRecord(asRecord(envelope.meta).pagination);
  const rows = Array.isArray(envelope.data) ? envelope.data.map(mapGoodsReceiptRegisterRow) : [];
  return { data: rows, count: num(pagination.count, rows.length) };
}

export function mapRequisitionAuditEvent(raw: unknown): IRequisitionAuditEvent {
  const r = asRecord(raw);
  const action = mapChoice(r.action) ?? { value: 'update', label: 'Update' };
  return {
    id: num(r.id),
    action: action.value,
    action_label: action.label,
    entity_type: str(r.entity_type),
    entity_id: typeof r.entity_id === 'number' ? r.entity_id : null,
    item_id: typeof r.item_id === 'number' ? r.item_id : null,
    actor: mapUserRef(r.actor),
    actor_ref: str(r.actor_ref),
    reason: str(r.reason),
    before: r.before ?? null,
    after: r.after ?? null,
    occurred_at: str(r.occurred_at),
    event_hash: str(r.event_hash),
  };
}

export function mapRequisitionAuditIntegrity(raw: unknown): IRequisitionAuditIntegrity {
  const r = asRecord(raw);
  return {
    is_valid: r.is_valid === true,
    event_count: num(r.event_count),
    first_broken_event_id: typeof r.first_broken_event_id === 'number' ? r.first_broken_event_id : null,
    head_hash: str(r.head_hash),
  };
}

/** Unwraps `{data: [...]}` (or a bare list) into mapped rows. */
export function mapList<T>(raw: unknown, mapRow: (row: unknown) => T): T[] {
  const data = Array.isArray(raw) ? raw : asRecord(raw).data;
  return Array.isArray(data) ? data.map(mapRow) : [];
}

export function unwrapData(raw: unknown): unknown {
  const record = asRecord(raw);
  return 'data' in record ? record.data : raw;
}

/** Short, human-checkable fingerprint (first 12 hex chars) of a SHA-256. */
export function shortHash(hash: string): string {
  return hash ? hash.slice(0, 12) : '—';
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/** Documents that prove a delivery; a goods receipt needs at least one. Mirrors the backend rule. */
export const RECEIPT_EVIDENCE_TYPES: ReadonlySet<RequisitionDocumentType> = new Set([
  'delivery_note',
  'goods_receipt',
  'handover_record',
  'inspection_report',
  'photo',
]);

export const DOCUMENT_TYPE_OPTIONS: { value: RequisitionDocumentType; label: string }[] = [
  { value: 'delivery_note', label: 'Delivery note' },
  { value: 'goods_receipt', label: 'Signed goods receipt' },
  { value: 'handover_record', label: 'Handover record' },
  { value: 'inspection_report', label: 'Inspection / acceptance report' },
  { value: 'photo', label: 'Photo of received goods' },
  { value: 'packing_list', label: 'Packing list' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'quotation', label: 'Quotation' },
  { value: 'purchase_order', label: 'Purchase order' },
  { value: 'order_confirmation', label: 'Order confirmation' },
  { value: 'contract', label: 'Contract' },
  { value: 'payment_proof', label: 'Payment proof' },
  { value: 'warranty', label: 'Warranty certificate' },
  { value: 'certificate', label: 'Certificate (CO/CQ, calibration)' },
  { value: 'donation_agreement', label: 'Donation / sponsorship agreement' },
  { value: 'transfer_record', label: 'Internal transfer record' },
  { value: 'loan_agreement', label: 'Loan / rental agreement' },
  { value: 'correction', label: 'Correction / cancellation record' },
  { value: 'other', label: 'Other' },
];

export const DISCREPANCY_OPTIONS: { value: ReceiptDiscrepancy; label: string; rejectOnly?: boolean }[] = [
  { value: 'none', label: 'As ordered' },
  { value: 'substitute', label: 'Substitute (different brand/model)' },
  { value: 'spec_mismatch', label: 'Specification differs' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'wrong_item', label: 'Wrong item (reject)', rejectOnly: true },
  { value: 'over_delivery', label: 'More than ordered (reject surplus)', rejectOnly: true },
  { value: 'other', label: 'Other deviation' },
];

/** Deviations whose units can never be accepted against the order line. Mirrors the backend rule. */
export const REJECT_ONLY_DISCREPANCIES: ReadonlySet<ReceiptDiscrepancy> = new Set(['wrong_item', 'over_delivery']);

export interface SourcingChannelOption {
  value: SourcingChannel;
  label: string;
  /** Short name for compact pickers. */
  short: string;
  hint: string;
  /** Who `supplier` names for this channel (mirrors the backend channel policy). */
  counterparty: string;
  /** Document needed before the request leaves draft; null when none is needed. */
  needs: string | null;
  /** The request's path from draft to received, in plain words. */
  steps: string[];
}

export const SOURCING_CHANNEL_OPTIONS: SourcingChannelOption[] = [
  {
    value: 'company_procurement', label: 'Company procurement', short: 'Company buys',
    hint: 'The company buys; the lab sends the request and receives.',
    counterparty: 'Vendor', needs: null,
    steps: ['Draft', 'Sent to company', 'Ordered by company', 'Received'],
  },
  {
    value: 'direct_purchase', label: 'Direct purchase by the lab', short: 'Lab buys',
    hint: 'Needs a quotation, PO, order confirmation or contract.',
    counterparty: 'Vendor', needs: 'Quotation, PO, order confirmation or contract',
    steps: ['Draft', 'Ordered by lab', 'Received'],
  },
  {
    value: 'donation', label: 'Donation / sponsorship', short: 'Donation',
    hint: 'Needs a donation agreement.',
    counterparty: 'Donor', needs: 'Donation agreement or contract',
    steps: ['Draft', 'Donation accepted', 'Received'],
  },
  {
    value: 'internal_transfer', label: 'Internal transfer', short: 'Transfer',
    hint: 'Needs an internal transfer record.',
    counterparty: 'Source unit', needs: 'Internal transfer record',
    steps: ['Draft', 'Transfer approved', 'Received'],
  },
  {
    value: 'loan', label: 'Loan / rental', short: 'Loan / rental',
    hint: 'Needs a loan agreement and a return date.',
    counterparty: 'Lender', needs: 'Loan agreement or contract',
    steps: ['Draft', 'Loan agreed', 'Received'],
  },
];

export const ACCEPTED_DOCUMENT_EXTENSIONS =
  '.pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.heic,.docx,.xlsx,.odt,.ods,.doc,.xls,.msg,.eml,.csv,.txt';
