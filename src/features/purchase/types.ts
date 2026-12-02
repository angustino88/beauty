export type TransactionType = 'payment' | 'refund';
export type ResourceKind = 'bench' | 'equipment' | 'license' | 'station';

export interface IPurchasePriority {
  id: number;
  code: string;
  name: string;
}

export interface IPurchaseItem {
  id: number;
  purchase_id?: number;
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
  /** Lab resources registered against this line. */
  allocated_count?: number;
  created_at: string;
}

export interface IPurchaseTransaction {
  id: number;
  purchase_id?: number;
  transaction_type: TransactionType;
  amount: string;
  settled_at: string;
  reference?: string;
  notes?: string;
  created_at: string;
}

export interface IPurchaseItemResource {
  id: number;
  purchase_item_id: number;
  resource_kind?: ResourceKind;
  resource_id: number;
  resource_name?: string;
  acquisition_price?: string;
  created_at: string;
}

export interface IPurchase {
  id: number;
  supplier: string;
  purchase_order_number: string;
  purchase_date: string;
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
  items?: IPurchaseItem[];
  receiving?: IPurchaseReceivingSummary;
  allowed_transitions?: IChoice[];
  /** Reference of this request in the company procurement system. */
  company_request_number?: string;
  /** How the goods reach the lab (company procurement, direct purchase, donation, transfer, loan). */
  channel?: IChoice;
  /** The channel's stages in order, with the channel's wording. */
  lifecycle?: IChoice[];
  /** What `supplier` means in this channel: Vendor, Donor, Source unit or Lender. */
  counterparty_label?: string;
  /** Document types of which one must be attached before the request leaves draft. */
  commit_evidence?: IChoice[];
  loan_return_date?: string | null;
  /** Sum of quantity × estimated unit price of the lines. */
  lines_total?: string;
  needed_by_date?: string | null;
  submitted_at?: string | null;
}

export interface IChoice {
  value: string;
  label: string;
}

export type PricingStatus = 'priced' | 'partially_priced' | 'unpriced';

export interface IPurchaseReceivingSummary {
  ordered_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  outstanding_quantity: number;
  allocated_quantity: number;
  active_receipt_count: number;
  voided_receipt_count: number;
  active_document_count: number;
  pricing_status: PricingStatus;
  pricing_status_label: string;
}

export type PurchaseDocumentType =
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
  | 'other';

export interface IUserRef {
  id: number;
  name: string;
}

export interface IPurchaseDocument {
  id: number;
  document_type: PurchaseDocumentType;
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

export interface IPurchaseReceiptLine {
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

export interface IPurchaseReceipt {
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
  lines: IPurchaseReceiptLine[];
  document_ids: number[];
  /** SHA-256 of the printed record; shown on every PDF page. */
  record_fingerprint: string;
  signed_record_count: number;
  record_url: string;
}

export interface IPurchaseAuditEvent {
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

export interface IPurchaseAuditIntegrity {
  is_valid: boolean;
  event_count: number;
  hashed_event_count: number;
  legacy_event_count: number;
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

export interface IUploadPurchaseDocumentPayload {
  file: File;
  document_type: PurchaseDocumentType;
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
}

export interface IPurchaseListPagination {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
}

export interface IPurchaseListResponse {
  data: IPurchase[];
  pagination: IPurchaseListPagination;
}

export interface IPurchaseQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  supplier?: string;
  currency?: string;
  status?: string;
}

export type SourcingChannel = 'company_procurement' | 'direct_purchase' | 'donation' | 'internal_transfer' | 'loan';

export interface ICreatePurchasePayload {
  sourcing_channel?: SourcingChannel;
  loan_return_date?: string;
  supplier?: string;
  needed_by_date?: string;
  purchase_order_number?: string;
  purchase_date: string;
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

export interface ICreatePurchaseItemPayload {
  description: string;
  quantity: number;
  /** Line money uses the purchase currency (wire: `unit_price: {amount, currency}`). */
  currency: string;
  unit_price: string;
  unit?: string;
  purpose?: string;
  priority_id?: number;
  notes?: string;
}

export interface IUpdatePurchaseItemPayload {
  description?: string;
  quantity?: number;
  currency: string;
  unit_price?: string;
  unit?: string;
  purpose?: string;
  priority_id?: number;
  notes?: string;
}

export interface IUpdatePurchaseDraftHeaderPayload {
  supplier?: string;
  purchase_date?: string;
  purchase_order_number?: string;
  currency?: string;
  total_amount?: string;
  status?: string;
  notes?: string;
}

export interface ICreatePurchaseTransactionPayload {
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
