export type TransactionType = 'payment' | 'refund';
export type ResourceKind = 'bench' | 'equipment' | 'license' | 'station';

export interface IRequisitionPriority {
  id: number;
  code: string;
  name: string;
}

export interface IRequisitionItem {
  id: number;
  requisition_id?: number;
  description: string;
  quantity: number;
  unit?: string;
  unit_price: string;
  line_value?: string;
  priority_id?: number;
  priority_code?: string;
  priority_name?: string;
  purpose?: string;
  notes?: string;
  version?: number;
  etag?: string;
  /** Units accepted on active goods receipts (GRN). */
  quantity_accepted?: number;
  quantity_rejected?: number;
  /** Units closed as never coming (short delivery accepted, back-order cancelled). */
  quantity_closed?: number;
  /** Ordered − accepted − closed. */
  quantity_outstanding?: number;
  /** Lab resources registered against this line. */
  allocated_count?: number;
  /** Why the closed units will not come; empty while nothing is closed. */
  close_reason?: LineCloseReason | '';
  /** The line of this requisition that this line replaces. */
  replaces_id?: number | null;
  /** Lines added to replace this one. */
  replaced_by?: number[];
  created_at: string;
}

export type LineCloseReason =
  | 'out_of_stock'
  | 'no_vendor'
  | 'discontinued'
  | 'short_delivery'
  | 'supplier_cancelled'
  | 'not_needed'
  | 'other';

export interface IRequisitionTransaction {
  id: number;
  requisition_id?: number;
  transaction_type: TransactionType;
  amount: string;
  settled_at: string;
  reference?: string;
  notes?: string;
  created_at: string;
}

export interface IRequisitionItemResource {
  id: number;
  requisition_item_id: number;
  resource_kind?: ResourceKind;
  resource_id: number;
  resource_name?: string;
  acquisition_price?: string;
  created_at: string;
}

export interface IRequisition {
  id: number;
  /** RQN-000042, from the API. */
  requisition_number: string;
  supplier: string;
  purchase_order_number: string;
  request_date: string;
  currency: string;
  status: string;
  status_label?: string;
  total_amount: string;
  total_display?: string;
  item_count: number;
  notes?: string;
  version?: number;
  etag?: string;
  created_at: string;
  updated_at: string;
  items?: IRequisitionItem[];
  receiving?: IRequisitionReceivingSummary;
  allowed_transitions?: IChoice[];
  /** Reference of this request in the company procurement system. */
  company_request_number?: string;
  /** How the goods reach the lab (company procurement, direct purchase, donation, transfer, loan). */
  channel?: IChoice;
  /** The channel's stages in order, with the channel's wording. */
  lifecycle?: IChoice[];
  /** What `supplier` means in this channel: Vendor, Donor, Comes from (transfers) or Lender. */
  counterparty_label?: string;
  /** Document types of which one must be attached before the request leaves draft. */
  commit_evidence?: IChoice[];
  loan_return_date?: string | null;
  /**
   * Internal transfer: where the goods come from, one kind only: a department (and group), a Lab Mango user, or
   * a typed-in team or person outside Lab Mango (`source_name`). All empty for other channels.
   */
  source_department?: IOrgUnitRef | null;
  source_group?: IOrgUnitRef | null;
  source_user?: IUserRef | null;
  source_name?: string;
  /** Sum of quantity × estimated unit price of the lines. */
  lines_total?: string;
  needed_by_date?: string | null;
  submitted_at?: string | null;
  /** Creator who owns the draft; null when it has no active owner (any coordinator may edit). */
  owner?: IUserRef | null;
  /** What the signed-in person may do with this draft and its collaborators. */
  access?: IRequisitionAccess;
  collaborator_count?: number;
  /** Still awaiting goods after the required date, or a loan kept past its return date. */
  is_overdue?: boolean;
  /** How many times the committed order was amended (change orders). */
  amendment_number?: number;
  /** When loaned equipment went back to the lender. */
  returned_at?: string | null;
  approval?: IRequisitionApproval;
  can_close_remaining?: boolean;
  /** A line still expecting units can be replaced (out of stock, no vendor, discontinued). */
  can_replace_lines?: boolean;
  can_record_return?: boolean;
  can_amend_order?: boolean;
}

export type ApprovalStatus = 'not_requested' | 'pending' | 'approved' | 'rejected' | 'stale';

/** Approval before the requisition is committed; the approver neither owns, edits nor requested it. */
export interface IRequisitionApproval {
  status: ApprovalStatus;
  status_label: string;
  /** Committing needs an approved current version (lab setting). */
  is_required: boolean;
  can_request: boolean;
  can_decide: boolean;
  requested_by: IUserRef | null;
  requested_at: string | null;
  /** People asked to approve; only they may decide. */
  approvers: IUserRef[];
  note: string;
  decided_by: IUserRef | null;
  decided_at: string | null;
  reason: string;
}

/** Someone the caller may ask to approve: holds approval rights, neither owns nor edits the draft. */
export interface IApproverCandidate {
  id: number;
  name: string;
  username: string;
}

/** Counts and totals over every requisition in scope (not one page). */
export interface IRequisitionRegisterSummary {
  total_count: number;
  status_counts: Record<string, number>;
  overdue_count: number;
  awaiting_delivery_count: number;
  supplier_count: number;
  line_count: number;
  estimated_totals: { amount: string; currency: string }[];
}

/** A line still expecting units, across sent and ordered requisitions. */
export interface IOutstandingLine {
  id: number;
  requisition: { id: number; name: string };
  /** The requisition's ETag, sent as If-Match when receiving. */
  requisition_etag: string;
  status: string;
  status_label: string;
  channel: string;
  channel_label: string;
  supplier: string;
  needed_by_date: string | null;
  description: string;
  unit: string;
  quantity: number;
  quantity_accepted: number;
  quantity_closed: number;
  quantity_outstanding: number;
  days_late: number | null;
  /** Whether the caller may receive this line (owner, editors, storekeepers); others only see it. */
  can_receive: boolean;
}

export interface IOutstandingLineQuery {
  page: number;
  page_size: number;
  q?: string;
  overdue?: boolean;
  requisition_id?: number;
  /** Only lines the caller may receive. */
  receivable?: boolean;
  /** Half-open window on the requisition's needed-by day (YYYY-MM-DD): after is kept, before is left out. */
  needed_by_date_after?: string;
  needed_by_date_before?: string;
}

export interface IOutstandingLineResponse {
  data: IOutstandingLine[];
  count: number;
}

export interface IDeliveryPart {
  requisition_id: number;
  if_match: string;
  lines: IRecordGoodsReceiptPayload['lines'];
  /** Further evidence already on this requisition; the shared proof is added to it. */
  document_ids?: number[];
}

/**
 * One physical delivery covering several requisitions; one goods receipt each, all or nothing. The proof of
 * delivery is sent once and filed on every requisition in the same transaction as the receipts.
 */
export interface IRecordDeliveryPayload {
  received_at: string;
  received_by_name?: string;
  carrier?: string;
  delivery_note_number?: string;
  notes?: string;
  parts: IDeliveryPart[];
  proof: File;
  proof_type: RequisitionDocumentType;
}

export interface IAmendOrderPayload {
  reason: string;
  lines: { item_id: number; quantity: number }[];
  new_lines: { description: string; quantity: number; unit_price: string; purpose: string; unit?: string }[];
  document_ids: number[];
}

export type RequisitionAccessRole = 'owner' | 'editor' | 'viewer' | 'receiver' | 'approver' | 'auditor' | 'none';
export type CollaboratorRole = 'editor' | 'viewer';

export interface IRequisitionAccess {
  role: RequisitionAccessRole;
  role_label: string;
  can_edit_draft: boolean;
  can_manage_collaborators: boolean;
  /** May open the requisition: owner, collaborator, chosen approver, storekeeper (once sent) or auditor. */
  can_read: boolean;
  /** May change it (status, order, payments, amendments): the owner and editors. */
  can_act: boolean;
  /** May upload evidence and record or void receipts: those who act, and storekeepers. */
  can_receive: boolean;
}

export interface IRequisitionCollaborator {
  user: IUserRef;
  role: CollaboratorRole;
  role_label: string;
  invited_by: IUserRef | null;
  created_at: string;
  updated_at: string;
}

export interface IRequisitionCollaborators {
  owner: IUserRef | null;
  access: IRequisitionAccess;
  collaborators: IRequisitionCollaborator[];
}

export interface ICollaboratorCandidate {
  id: number;
  name: string;
  username: string;
  email: string;
}

/** Line fields editable in the requisition sheet (also the presence "editing" hint). */
export type SheetField = 'description' | 'quantity' | 'unit' | 'unit_price' | 'purpose' | 'priority_id' | 'notes';

/** Who last saved one cell of a line, from the audit trail. */
export interface ILineCellChange {
  item_id: number;
  field: SheetField;
  /** Null for an API key or a removed account. */
  actor: IUserRef | null;
  changed_at: string;
  /** The line was added with this value rather than edited. */
  is_creation: boolean;
}

/** Someone online is editing one cell of a line right now. */
export interface IRequisitionEditing {
  user: IUserRef;
  item_id: number;
  field: SheetField;
  /** Typing in the cell; otherwise it is only selected. */
  is_typing: boolean;
}

export interface IRequisitionPresence {
  version: number;
  online: IUserRef[];
  editing: IRequisitionEditing[];
}

/** A message on ws/requisitions/{id}: a committed change (refetch) or who is online and editing what. */
export type RequisitionLiveMessage =
  | {
      kind: 'changed';
      version: number | null;
      item_id: number | null;
      /** Every line the change touched (a batch touches many). */
      item_ids: number[];
      action: string;
      actor: IUserRef | null;
    }
  | { kind: 'presence'; online: IUserRef[]; editing: IRequisitionEditing[] };

export interface IChoice {
  value: string;
  label: string;
}

export type PricingStatus = 'priced' | 'partially_priced' | 'unpriced';

export interface IRequisitionReceivingSummary {
  ordered_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  outstanding_quantity: number;
  allocated_quantity: number;
  active_receipt_count: number;
  voided_receipt_count: number;
  active_document_count: number;
  /** Units closed as never coming. */
  closed_quantity: number;
  pricing_status: PricingStatus;
  pricing_status_label: string;
}

export type RequisitionDocumentType =
  | 'quotation'
  | 'purchase_order'
  | 'order_confirmation'
  | 'contract'
  | 'packing_list'
  | 'delivery_note'
  | 'goods_receipt'
  | 'handover_record'
  | 'inspection_report'
  | 'photo'
  | 'invoice'
  | 'payment_proof'
  | 'warranty'
  | 'certificate'
  | 'donation_agreement'
  | 'transfer_record'
  | 'loan_agreement'
  | 'correction'
  | 'order_amendment'
  | 'supplier_notice'
  | 'return_record'
  | 'other';

/** A person on a requisition: the API's standard user relation (REL-3), as in every other feature. */
export interface IUserRef {
  id: number;
  username: string;
  display_name: string;
}

export interface IRequisitionDocument {
  id: number;
  document_type: RequisitionDocumentType;
  document_type_label: string;
  reference_number: string;
  document_date: string | null;
  description: string;
  original_filename: string;
  content_type: string;
  size: number;
  sha256: string;
  receipt_id: number | null;
  receipt_number: string | null;
  uploaded_by: IUserRef | null;
  uploaded_at: string;
  is_voided: boolean;
  voided_at: string | null;
  voided_by: IUserRef | null;
  void_reason: string;
  download_url: string;
}

export interface IGoodsReceiptLine {
  id: number;
  item_id: number;
  item_name: string;
  quantity_accepted: number;
  quantity_rejected: number;
  serial_numbers: string[];
  condition_notes: string;
  discrepancy: ReceiptDiscrepancy;
  discrepancy_label: string;
  /** What actually arrived when it differs from the ordered line. */
  received_description: string;
}

export type ReceiptDiscrepancy =
  | 'none'
  | 'substitute'
  | 'spec_mismatch'
  | 'damaged'
  | 'wrong_item'
  | 'over_delivery'
  | 'other';

export interface IGoodsReceipt {
  id: number;
  receipt_number: string;
  sequence: number;
  received_at: string;
  received_by_name: string;
  carrier: string;
  delivery_note_number: string;
  notes: string;
  recorded_by: IUserRef | null;
  recorded_at: string;
  is_voided: boolean;
  voided_at: string | null;
  voided_by: IUserRef | null;
  void_reason: string;
  lines: IGoodsReceiptLine[];
  document_ids: number[];
  /** SHA-256 of the printed record; shown on every PDF page. */
  record_fingerprint: string;
  signed_record_count: number;
  record_url: string;
}

/** A row of the Receiving Management register: a goods receipt and the requisition it belongs to. */
export interface IGoodsReceiptRegisterRow extends IGoodsReceipt {
  /** `name` is the requisition number and supplier ("RQN-000042 · Acme"). */
  requisition: { id: number; name: string };
  /** Whether the caller may receive on the requisition (upload the signed record, void). */
  can_receive: boolean;
}

export type GoodsReceiptState = 'active' | 'voided' | 'awaiting_signature';

export interface IGoodsReceiptRegisterQuery {
  page: number;
  page_size: number;
  state?: GoodsReceiptState;
  q?: string;
  /** Only receipts the caller may receive on. */
  receivable?: boolean;
  /** Half-open window on the delivery time (YYYY-MM-DD is midnight in the server time zone): before is left out. */
  received_at_after?: string;
  received_at_before?: string;
}

export interface IGoodsReceiptRegisterResponse {
  data: IGoodsReceiptRegisterRow[];
  count: number;
}

export interface IRequisitionAuditEvent {
  id: number;
  action: string;
  action_label: string;
  entity_type: string;
  entity_id: number | null;
  item_id: number | null;
  actor: IUserRef | null;
  actor_ref: string;
  reason: string;
  before: unknown;
  after: unknown;
  occurred_at: string;
  event_hash: string;
}

export interface IRequisitionAuditIntegrity {
  is_valid: boolean;
  event_count: number;
  first_broken_event_id: number | null;
  head_hash: string;
}

export interface IRecordGoodsReceiptPayload {
  received_at: string;
  received_by_name?: string;
  carrier?: string;
  delivery_note_number?: string;
  notes?: string;
  lines: {
    item_id: number;
    quantity_accepted: number;
    quantity_rejected?: number;
    serial_numbers?: string[];
    condition_notes?: string;
    discrepancy?: ReceiptDiscrepancy;
    received_description?: string;
  }[];
  document_ids: number[];
}

export interface IUploadRequisitionDocumentPayload {
  file: File;
  document_type: RequisitionDocumentType;
  reference_number?: string;
  document_date?: string;
  description?: string;
  /** Attach to an existing goods receipt (e.g. the signed record). */
  receipt_id?: number;
}

export interface IRevisePricesPayload {
  reason: string;
  currency: string;
  total_amount?: string;
  lines: { item_id: number; unit_price: string }[];
  /** The invoice, quotation or confirmation behind the new prices (required). */
  document_ids: number[];
}

export interface IRequisitionListPagination {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
}

export interface IRequisitionListResponse {
  data: IRequisition[];
  pagination: IRequisitionListPagination;
}

export interface IRequisitionQueryParams {
  page?: number;
  page_size?: number;
  /** Only requisitions the signed-in person was invited to. */
  shared_with_me?: boolean;
  /** Number, supplier, company references, notes or a line description (server-side). */
  q?: string;
  status?: string;
  /** Only late requisitions. */
  overdue?: boolean;
  /** Only internal transfers from this department / group. */
  source_department?: number;
  source_group?: number;
  source_user?: number;
  /** Half-open windows on the request and needed-by days (YYYY-MM-DD): after is kept, before is left out. */
  request_date_after?: string;
  request_date_before?: string;
  needed_by_date_after?: string;
  needed_by_date_before?: string;
  ordering?: '-request_date' | 'request_date' | 'needed_by_date' | '-needed_by_date' | '-updated';
}

export type SourcingChannel = 'company_procurement' | 'direct_purchase' | 'donation' | 'internal_transfer' | 'loan';

/** A labs department or group, as a relation. */
export interface IOrgUnitRef {
  id: number;
  name: string;
}

/** An active department an internal transfer can come from, with its active groups. */
export interface ISourceUnit extends IOrgUnitRef {
  groups: IOrgUnitRef[];
}

/** The source fields of the create and draft-header payloads (internal transfers only; one kind is set). */
export interface ISourceUnitPayload {
  source_department_id?: number | null;
  source_group_id?: number | null;
  source_user_id?: number | null;
  source_name?: string;
}

export interface ICreateRequisitionPayload extends ISourceUnitPayload {
  sourcing_channel?: SourcingChannel;
  loan_return_date?: string;
  supplier?: string;
  needed_by_date?: string;
  purchase_order_number?: string;
  request_date: string;
  currency?: string;
  total_amount: string;
  notes?: string;
  items?: {
    description: string;
    quantity: number;
    unit_price: string;
    unit?: string;
    purpose?: string;
    priority_id?: number;
    notes?: string;
  }[];
}

export interface ICreateRequisitionItemPayload {
  description: string;
  quantity: number;
  /** Line money uses the requisition currency (wire: `unit_price: {amount, currency}`). */
  currency: string;
  unit_price: string;
  unit?: string;
  purpose?: string;
  priority_id?: number;
  notes?: string;
}

export interface IUpdateRequisitionItemPayload {
  description?: string;
  quantity?: number;
  currency: string;
  unit_price?: string;
  /** `null` clears the unit, purpose or priority (PATCH). */
  unit?: string | null;
  purpose?: string | null;
  priority_id?: number | null;
  notes?: string;
}

export interface IUpdateRequisitionDraftHeaderPayload extends ISourceUnitPayload {
  supplier?: string;
  request_date?: string;
  needed_by_date?: string | null;
  loan_return_date?: string | null;
  purchase_order_number?: string;
  currency?: string;
  total_amount?: string;
  status?: string;
  notes?: string;
}

export interface ICreateRequisitionTransactionPayload {
  transaction_type: TransactionType;
  currency: string;
  amount: string;
  settled_at: string;
  reference?: string;
  notes?: string;
}

export interface IAllocateResourcePayload {
  resource_kind: ResourceKind;
  resource_id: number;
  currency: string;
  acquisition_price: string;
}

export type LineConflictReason = 'changed' | 'removed' | 'locked';

/** Answer of POST /requisitions/{id}/actions/apply-line-changes. */
export interface ILineChangesResult {
  updated: IRequisitionItem[];
  created: IRequisitionItem[];
  deleted: number[];
  /** Lines not written because they moved on; the others were applied. */
  conflicts: { item_id: number; reason: LineConflictReason; current: IRequisitionItem | null }[];
}
