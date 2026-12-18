/** Receiving Management's goods receipts view, searched for one receipt and with that row marked. */
export function goodsReceiptLink(receiptNumber: string): string {
  return `/receiving?${new URLSearchParams({ view: 'receipts', grn: receiptNumber }).toString()}`;
}

/** Requisition Management with one requisition open (the link notifications use too). */
export function requisitionLink(requisitionId: number): string {
  return `/requisitions?open=${requisitionId}`;
}
