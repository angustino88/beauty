/**
 * Wire → UI mappers for goods receipts (GRN), evidence documents and the requisition audit trail.
 * The API wraps enums as `{value, label}` (ENU-1) and relations as `{id, name}`; the UI keeps flat fields.
 */
import { COMPANY } from '../../shared/config/company.ts';
import type {
  IChoice,
  IRequisitionAuditEvent,
  IRequisitionAuditIntegrity,
  IRequisitionDocument,
  IRequisitionItem,
  LineCloseReason,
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
  IOutstandingLine,
  IOutstandingLineResponse,
  IRequisitionApproval,
  IApproverCandidate,
  ApprovalStatus,
  IRequisitionRegisterSummary,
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

/** The API's standard user relation `{id, username, display_name}` (REL-3). */
export function mapUserRef(raw: unknown): IUserRef | null {
  const record = asRecord(raw);
  if (typeof record.id !== 'number') return null;
  const username = str(record.username);
  return { id: record.id, username, display_name: str(record.display_name) || username || `User ${record.id}` };
}

/** A person offered in a picker (approver or collaborator candidate): `{id, name, username}`. */
export function mapPersonPick(raw: unknown): { id: number; name: string; username: string } | null {
  const record = asRecord(raw);
  if (typeof record.id !== 'number') return null;
  const username = str(record.username);
  return { id: record.id, name: str(record.name) || username || `User ${record.id}`, username };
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
    closed_quantity: num(r.closed_quantity),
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
    // FIL-1: name, size_bytes, checksum {algorithm, value} and status {value, label}.
    original_filename: str(r.name),
    content_type: str(r.content_type),
    size: num(r.size_bytes),
    sha256: str(asRecord(r.checksum).value),
    receipt_id: typeof receipt.id === 'number' ? receipt.id : null,
    receipt_number: typeof receipt.name === 'string' ? receipt.name : null,
    uploaded_by: mapUserRef(r.uploaded_by),
    uploaded_at: str(r.uploaded_at),
    is_voided: mapChoice(r.status)?.value === 'voided',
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
  return {
    ...mapGoodsReceipt(raw),
    requisition: { id: num(requisition.id), name: str(requisition.name) },
    // Older APIs send no flag: the server still refuses what the caller may not do.
    can_receive: asRecord(raw).can_receive !== false,
  };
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

/** One page of a paged list, `{data: [...], meta: {pagination: {count}}}`, for `readEveryPage`. */
export function mapPage<T>(raw: unknown, mapRow: (row: unknown) => T, page: number, pageSize: number) {
  const rows = mapList(raw, mapRow);
  const count = num(asRecord(asRecord(asRecord(raw).meta).pagination).count, rows.length);
  return { rows, count, hasNext: page * pageSize < count };
}

export function unwrapData(raw: unknown): unknown {
  const record = asRecord(raw);
  return 'data' in record ? record.data : raw;
}

/** Short, human-checkable fingerprint (first 12 hex chars) of a SHA-256. */
/** Why the outstanding units of a line will never arrive. */
export const CLOSE_REASON_OPTIONS: { value: LineCloseReason; label: string; replaceable: boolean }[] = [
  { value: 'out_of_stock', label: 'Out of stock', replaceable: true },
  { value: 'no_vendor', label: 'No vendor can supply it', replaceable: true },
  { value: 'discontinued', label: 'Discontinued', replaceable: true },
  { value: 'supplier_cancelled', label: 'Cancelled by the supplier or company', replaceable: true },
  { value: 'short_delivery', label: 'Short delivery accepted', replaceable: false },
  { value: 'not_needed', label: 'No longer needed', replaceable: false },
  { value: 'other', label: 'Other', replaceable: true },
];

export function closeReasonLabel(code: string | undefined): string {
  return CLOSE_REASON_OPTIONS.find((option) => option.value === code)?.label ?? '';
}

/**
 * Documents that prove a change to a committed order (close, replace, amend, reprice): the supplier's or the
 * company's own word. Mirrors the server's ORDER_CHANGE_EVIDENCE_TYPES.
 */
export const ORDER_CHANGE_EVIDENCE_TYPES: ReadonlySet<RequisitionDocumentType> = new Set<RequisitionDocumentType>([
  'supplier_notice',
  'order_amendment',
  'order_confirmation',
  'purchase_order',
  'quotation',
  'invoice',
  'contract',
  'correction',
]);

/** What proves the company placed the order. Mirrors the server's COMPANY_ORDER_EVIDENCE_TYPES. */
export const COMPANY_ORDER_EVIDENCE_TYPES: ReadonlySet<RequisitionDocumentType> = new Set<RequisitionDocumentType>([
  'purchase_order',
  'order_confirmation',
  'contract',
]);

/**
 * What proves a step back: cancelling or returning a sent request, voiding a receipt or a document, removing a
 * resource link. Mirrors the server's CORRECTION_EVIDENCE_TYPES.
 */
export const CORRECTION_EVIDENCE_TYPES: ReadonlySet<RequisitionDocumentType> = new Set<RequisitionDocumentType>([
  'correction',
  'supplier_notice',
  'order_amendment',
]);

export const CORRECTION_KINDS = "a correction / cancellation record, or the supplier's or company's notice";
export const COMPANY_ORDER_KINDS = "the company's purchase order, order confirmation or contract";

/** A live document, not tied to a receipt, of one of the given types (and not the one being voided). */
export function isEvidenceOf(
  doc: IRequisitionDocument,
  types: ReadonlySet<RequisitionDocumentType>,
  exclude?: number,
): boolean {
  return !doc.is_voided && doc.receipt_id === null && types.has(doc.document_type) && doc.id !== exclude;
}

export function isOrderChangeEvidence(doc: IRequisitionDocument): boolean {
  return isEvidenceOf(doc, ORDER_CHANGE_EVIDENCE_TYPES);
}

/** How a line relates to replacements: "Replaced by …" / "Replaces …", using the other lines' descriptions. */
export function replacementNotes(item: IRequisitionItem, items: IRequisitionItem[]): { replaces?: string; replacedBy: string[] } {
  const name = (id: number) => items.find((other) => other.id === id)?.description ?? `line ${id}`;
  return {
    replaces: item.replaces_id ? name(item.replaces_id) : undefined,
    replacedBy: (item.replaced_by ?? []).map(name),
  };
}

export function shortHash(hash: string): string {
  return hash ? hash.slice(0, 12) : '—';
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/** Documents that prove a delivery; a goods receipt needs at least one. Mirrors the backend rule. */
export function mapRequisitionApproval(raw: unknown): IRequisitionApproval | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Raw;
  const status = mapChoice(r.status) ?? { value: 'not_requested', label: 'Not requested' };
  return {
    status: status.value as ApprovalStatus,
    status_label: status.label,
    is_required: r.is_required === true,
    can_request: r.can_request === true,
    can_decide: r.can_decide === true,
    requested_by: mapUserRef(r.requested_by),
    requested_at: nullableStr(r.requested_at),
    approvers: Array.isArray(r.approvers) ? r.approvers.flatMap((p) => mapUserRef(p) ?? []) : [],
    note: str(r.note),
    decided_by: mapUserRef(r.decided_by),
    decided_at: nullableStr(r.decided_at),
    reason: str(r.reason),
  };
}

export function mapApproverCandidates(raw: unknown): IApproverCandidate[] {
  const rows = asRecord(raw).data ?? raw;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): IApproverCandidate[] => {
    const person = mapPersonPick(row);
    return person ? [person] : [];
  });
}

export function mapRequisitionRegisterSummary(raw: unknown): IRequisitionRegisterSummary {
  const r = asRecord(asRecord(raw).data ?? raw);
  const counts: Record<string, number> = {};
  if (Array.isArray(r.status_counts)) {
    for (const row of r.status_counts) {
      const status = mapChoice(asRecord(row).status);
      if (status) counts[status.value] = num(asRecord(row).count);
    }
  }
  return {
    total_count: num(r.total_count),
    status_counts: counts,
    overdue_count: num(r.overdue_count),
    awaiting_delivery_count: num(r.awaiting_delivery_count),
    supplier_count: num(r.supplier_count),
    line_count: num(r.line_count),
    estimated_totals: Array.isArray(r.estimated_totals)
      ? r.estimated_totals.map((row) => ({ amount: str(asRecord(row).amount, '0.00'), currency: str(asRecord(row).currency) }))
      : [],
  };
}

export function mapOutstandingLine(raw: unknown): IOutstandingLine {
  const r = asRecord(raw);
  const requisition = asRecord(r.requisition);
  const status = mapChoice(r.status) ?? { value: '', label: '' };
  const channel = mapChoice(r.channel) ?? { value: '', label: '' };
  return {
    id: num(r.id),
    requisition: { id: num(requisition.id), name: str(requisition.name) },
    requisition_etag: str(r.requisition_etag),
    status: status.value,
    status_label: status.label,
    channel: channel.value,
    channel_label: channel.label,
    supplier: str(r.supplier),
    needed_by_date: nullableStr(r.needed_by_date),
    description: str(r.description),
    unit: str(r.unit),
    quantity: num(r.quantity),
    quantity_accepted: num(r.quantity_accepted),
    quantity_closed: num(r.quantity_closed),
    quantity_outstanding: num(r.quantity_outstanding),
    days_late: typeof r.days_late === 'number' ? r.days_late : null,
    can_receive: r.can_receive !== false,
  };
}

/** `{data: [...], meta: {pagination: {count}}}` from GET /api/labs/requisition-lines/outstanding. */
export function mapOutstandingLineResponse(raw: unknown): IOutstandingLineResponse {
  const envelope = asRecord(raw);
  const pagination = asRecord(asRecord(envelope.meta).pagination);
  const rows = Array.isArray(envelope.data) ? envelope.data.map(mapOutstandingLine) : [];
  return { data: rows, count: num(pagination.count, rows.length) };
}

/** The lowest quantity a line can be amended to: what already arrived, was closed, or has a registered resource. */
export const amendFloor = (item: { quantity_accepted?: number; quantity_closed?: number; allocated_count?: number }): number =>
  Math.max((item.quantity_accepted ?? 0) + (item.quantity_closed ?? 0), item.allocated_count ?? 0, 1);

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
  { value: 'order_amendment', label: 'Order amendment / change order' },
  { value: 'supplier_notice', label: 'Supplier / company notice' },
  { value: 'return_record', label: 'Return / handback record' },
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
  /** Placeholder for the counterparty name (transfers use the "Comes from" picker instead). */
  counterpartyPlaceholder: string;
  /** Placeholder for the order or agreement reference. */
  referencePlaceholder: string;
}

export const SOURCING_CHANNEL_OPTIONS: SourcingChannelOption[] = [
  {
    value: 'company_procurement', label: 'Company procurement', short: 'Company buys',
    hint: 'The company buys; the lab sends the request and receives.',
    counterparty: 'Vendor', needs: null,
    steps: ['Draft', 'Sent to company', 'Ordered by company', 'Received'],
    counterpartyPlaceholder: 'Leave blank if the company chooses the vendor', referencePlaceholder: 'Recorded once the company orders',
  },
  {
    value: 'direct_purchase', label: 'Direct purchase by the lab', short: 'Lab buys',
    hint: 'Needs a quotation, PO, order confirmation or contract.',
    counterparty: 'Vendor', needs: 'Quotation, PO, order confirmation or contract',
    steps: ['Draft', 'Ordered by lab', 'Received'],
    counterpartyPlaceholder: 'e.g. Thorlabs GmbH', referencePlaceholder: 'e.g. PO-2026-001',
  },
  {
    value: 'donation', label: 'Donation / sponsorship', short: 'Donation',
    hint: 'Needs a donation agreement.',
    counterparty: 'Donor', needs: 'Donation agreement or contract',
    steps: ['Draft', 'Donation accepted', 'Received'],
    counterpartyPlaceholder: `e.g. ${COMPANY.name} Foundation`, referencePlaceholder: 'e.g. DON-2026-004',
  },
  {
    value: 'internal_transfer', label: 'Internal transfer', short: 'Transfer',
    hint: 'Needs an internal transfer record.',
    counterparty: 'Comes from', needs: 'Internal transfer record',
    steps: ['Draft', 'Transfer approved', 'Received'],
    counterpartyPlaceholder: 'Search or type a name', referencePlaceholder: 'e.g. TR-2026-014',
  },
  {
    value: 'loan', label: 'Loan / rental', short: 'Loan / rental',
    hint: 'Needs a loan agreement and a return date.',
    counterparty: 'Lender', needs: 'Loan agreement or contract',
    steps: ['Draft', 'Loan agreed', 'Received', 'Returned to lender'],
    counterpartyPlaceholder: 'e.g. Keysight rental service', referencePlaceholder: 'e.g. RENT-2026-017',
  },
];

export const ACCEPTED_DOCUMENT_EXTENSIONS =
  '.pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.heic,.docx,.xlsx,.odt,.ods,.doc,.xls,.msg,.eml,.csv,.txt';
