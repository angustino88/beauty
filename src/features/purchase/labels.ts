/**
 * Field names used across the purchase-request screens, kept in one place so every view, form and PDF-facing
 * label uses the same wording (sentence case, "no." for identifiers, "date" for dates).
 */
export const FIELD = {
  requestNo: 'Requisition no.',
  companyPrNo: 'Company PR no.',
  companyPoNo: 'Company PO no.',
  agreementNo: 'Agreement / PO no.',
  requestDate: 'Request date',
  requiredDate: 'Required date',
  returnDueDate: 'Return due date',
  submissionDate: 'Submission date',
  lastModified: 'Last modified',
  estimatedAmount: 'Estimated amount',
  receivedQuantity: 'Received quantity',
  documents: 'Documents',
  documentNo: 'Document no.',
  documentDate: 'Document date',
  sourcingChannel: 'Sourcing channel',
} as const;

/** Company PO no. for company procurement, Agreement / PO no. for the other channels. */
export const referenceLabel = (isCompanyChannel: boolean): string =>
  isCompanyChannel ? FIELD.companyPoNo : FIELD.agreementNo;

/**
 * Requisition number of a purchase request (RQN-000042), the same as the backend's printed request form
 * (core/labs/features/procurement/api/pdf_records.py). Six digits, like support tickets (SUP-000001).
 */
export const requestNumber = (id: number): string => `RQN-${String(id).padStart(6, '0')}`;
