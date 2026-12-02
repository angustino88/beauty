/**
 * Equipment intake endpoints: lifecycle actions, evidence documents, goods receipts (GRN), price revisions and
 * the hash-chained audit trail. State-changing calls send the purchase strong ETag in `If-Match`.
 */
import { baseApi } from '@/shared/lib/api';
import { wireMoney } from './wire.ts';
import type {
  IPurchase,
  IPurchaseAuditEvent,
  IPurchaseAuditIntegrity,
  IPurchaseDocument,
  IPurchaseReceipt,
  IRecordGoodsReceiptPayload,
  IRevisePricesPayload,
  IUploadPurchaseDocumentPayload,
} from './types';
import { mapPurchase } from './mapper';
import {
  mapList,
  mapPurchaseAuditEvent,
  mapPurchaseAuditIntegrity,
  mapPurchaseDocument,
  mapPurchaseReceipt,
  unwrapData,
} from './receivingMapper.ts';

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export type PurchaseTransition = 'submitted' | 'ordered' | 'draft' | 'cancelled';

export interface IPurchaseReferences {
  company_request_number?: string;
  purchase_order_number?: string;
  supplier?: string;
}

/** Sends only the references the user filled in; omitted keys leave stored values unchanged. */
const compactReferences = (refs?: IPurchaseReferences) =>
  Object.fromEntries(Object.entries(refs ?? {}).filter(([, v]) => typeof v === 'string' && v.trim() !== '').map(([k, v]) => [k, (v as string).trim()]));

/** Everything a lifecycle/receipt change can affect in the drawer. */
const purchaseTags = (purchaseId: number) => [
  { type: 'Purchase' as const, id: purchaseId },
  { type: 'Purchase' as const, id: 'LIST' },
  { type: 'Purchase' as const, id: `items-${purchaseId}` },
  { type: 'Purchase' as const, id: `documents-${purchaseId}` },
  { type: 'Purchase' as const, id: `receipts-${purchaseId}` },
  { type: 'Purchase' as const, id: `audit-${purchaseId}` },
];

export const purchaseReceivingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    changePurchaseStatus: build.mutation<
      IPurchase,
      {
        purchaseId: number;
        ifMatch: string;
        toStatus: PurchaseTransition;
        reason?: string;
        references?: IPurchaseReferences;
      }
    >({
      query: ({ purchaseId, ifMatch, toStatus, reason, references }) => ({
        url: `/api/labs/purchases/${purchaseId}/actions/change-status`,
        method: 'POST',
        headers: { 'If-Match': ifMatch },
        body: { to_status: toStatus, reason: reason ?? '', ...compactReferences(references) },
      }),
      transformResponse: (res: unknown) => mapPurchase(unwrapData(res)),
      invalidatesTags: (_res, _err, { purchaseId }) => purchaseTags(purchaseId),
    }),

    updatePurchaseReferences: build.mutation<
      IPurchase,
      { purchaseId: number; ifMatch: string; references: IPurchaseReferences; reason?: string }
    >({
      query: ({ purchaseId, ifMatch, references, reason }) => ({
        url: `/api/labs/purchases/${purchaseId}/actions/update-references`,
        method: 'POST',
        headers: { 'If-Match': ifMatch },
        body: { ...compactReferences(references), reason: reason ?? '' },
      }),
      transformResponse: (res: unknown) => mapPurchase(unwrapData(res)),
      invalidatesTags: (_res, _err, { purchaseId }) => purchaseTags(purchaseId),
    }),

    getPurchaseDocuments: build.query<IPurchaseDocument[], number>({
      query: (purchaseId) => ({ url: `/api/labs/purchases/${purchaseId}/documents` }),
      transformResponse: (res: unknown) => mapList(res, mapPurchaseDocument),
      providesTags: (_res, _err, purchaseId) => [{ type: 'Purchase', id: `documents-${purchaseId}` }],
    }),

    uploadPurchaseDocument: build.mutation<IPurchaseDocument, { purchaseId: number; body: IUploadPurchaseDocumentPayload }>({
      query: ({ purchaseId, body }) => {
        const form = new FormData();
        form.append('file', body.file, body.file.name);
        form.append('document_type', body.document_type);
        if (body.reference_number) form.append('reference_number', body.reference_number);
        if (body.document_date) form.append('document_date', body.document_date);
        if (body.description) form.append('description', body.description);
        if (body.receipt_id !== undefined) form.append('receipt_id', String(body.receipt_id));
        return { url: `/api/labs/purchases/${purchaseId}/documents`, method: 'POST', body: form };
      },
      transformResponse: (res: unknown) => mapPurchaseDocument(unwrapData(res)),
      invalidatesTags: (_res, _err, { purchaseId }) => [
        { type: 'Purchase', id: `documents-${purchaseId}` },
        { type: 'Purchase', id: `receipts-${purchaseId}` },
        { type: 'Purchase', id: `audit-${purchaseId}` },
        { type: 'Purchase', id: purchaseId },
      ],
    }),

    voidPurchaseDocument: build.mutation<IPurchaseDocument, { purchaseId: number; documentId: number; reason: string }>({
      query: ({ purchaseId, documentId, reason }) => ({
        url: `/api/labs/purchases/${purchaseId}/documents/${documentId}/actions/void`,
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: unknown) => mapPurchaseDocument(unwrapData(res)),
      invalidatesTags: (_res, _err, { purchaseId }) => [
        { type: 'Purchase', id: `documents-${purchaseId}` },
        { type: 'Purchase', id: `audit-${purchaseId}` },
        { type: 'Purchase', id: purchaseId },
      ],
    }),

    downloadPurchaseDocument: build.mutation<null, { url: string; filename: string }>({
      query: ({ url, filename }) => ({
        url,
        method: 'GET',
        responseHandler: async (response: Response) => {
          if (!response.ok) return response.json().catch(() => null);
          saveBlob(await response.blob(), filename);
          return null;
        },
      }),
    }),

    getPurchaseReceipts: build.query<IPurchaseReceipt[], number>({
      query: (purchaseId) => ({ url: `/api/labs/purchases/${purchaseId}/receipts` }),
      transformResponse: (res: unknown) => mapList(res, mapPurchaseReceipt),
      providesTags: (_res, _err, purchaseId) => [{ type: 'Purchase', id: `receipts-${purchaseId}` }],
    }),

    recordGoodsReceipt: build.mutation<IPurchaseReceipt, { purchaseId: number; ifMatch: string; body: IRecordGoodsReceiptPayload }>({
      query: ({ purchaseId, ifMatch, body }) => ({
        url: `/api/labs/purchases/${purchaseId}/receipts`,
        method: 'POST',
        headers: { 'If-Match': ifMatch },
        body,
      }),
      transformResponse: (res: unknown) => mapPurchaseReceipt(unwrapData(res)),
      invalidatesTags: (_res, _err, { purchaseId }) => purchaseTags(purchaseId),
    }),

    voidGoodsReceipt: build.mutation<IPurchaseReceipt, { purchaseId: number; receiptId: number; ifMatch: string; reason: string }>({
      query: ({ purchaseId, receiptId, ifMatch, reason }) => ({
        url: `/api/labs/purchases/${purchaseId}/receipts/${receiptId}/actions/void`,
        method: 'POST',
        headers: { 'If-Match': ifMatch },
        body: { reason },
      }),
      transformResponse: (res: unknown) => mapPurchaseReceipt(unwrapData(res)),
      invalidatesTags: (_res, _err, { purchaseId }) => purchaseTags(purchaseId),
    }),

    revisePurchasePrices: build.mutation<IPurchase, { purchaseId: number; ifMatch: string; body: IRevisePricesPayload }>({
      query: ({ purchaseId, ifMatch, body }) => ({
        url: `/api/labs/purchases/${purchaseId}/actions/revise-prices`,
        method: 'POST',
        headers: { 'If-Match': ifMatch },
        body: {
          reason: body.reason,
          ...(body.total_amount !== undefined ? { total: wireMoney(body.total_amount, body.currency) } : {}),
          lines: body.lines.map((line) => ({ item_id: line.item_id, unit_price: wireMoney(line.unit_price, body.currency) })),
        },
      }),
      transformResponse: (res: unknown) => mapPurchase(unwrapData(res)),
      invalidatesTags: (_res, _err, { purchaseId }) => [
        ...purchaseTags(purchaseId),
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    getPurchaseAuditEvents: build.query<IPurchaseAuditEvent[], number>({
      query: (purchaseId) => ({ url: `/api/labs/purchases/${purchaseId}/audit-events` }),
      transformResponse: (res: unknown) => mapList(res, mapPurchaseAuditEvent),
      providesTags: (_res, _err, purchaseId) => [{ type: 'Purchase', id: `audit-${purchaseId}` }],
    }),

    getPurchaseAuditIntegrity: build.query<IPurchaseAuditIntegrity, number>({
      query: (purchaseId) => ({ url: `/api/labs/purchases/${purchaseId}/audit-integrity` }),
      transformResponse: (res: unknown) => mapPurchaseAuditIntegrity(unwrapData(res)),
      providesTags: (_res, _err, purchaseId) => [{ type: 'Purchase', id: `audit-${purchaseId}` }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useChangePurchaseStatusMutation,
  useUpdatePurchaseReferencesMutation,
  useGetPurchaseDocumentsQuery,
  useUploadPurchaseDocumentMutation,
  useVoidPurchaseDocumentMutation,
  useDownloadPurchaseDocumentMutation,
  useGetPurchaseReceiptsQuery,
  useRecordGoodsReceiptMutation,
  useVoidGoodsReceiptMutation,
  useRevisePurchasePricesMutation,
  useGetPurchaseAuditEventsQuery,
  useGetPurchaseAuditIntegrityQuery,
} = purchaseReceivingApi;
