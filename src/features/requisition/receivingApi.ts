/**
 * Equipment intake endpoints: lifecycle actions, evidence documents, goods receipts (GRN), price revisions and
 * the hash-chained audit trail. State-changing calls send the requisition strong ETag in `If-Match`.
 */
import { baseApi } from '@/shared/lib/api';
import { wireMoney } from './wire.ts';
import type {
  IRequisition,
  IRequisitionAuditEvent,
  IRequisitionAuditIntegrity,
  IRequisitionDocument,
  IGoodsReceipt,
  IGoodsReceiptRegisterQuery,
  IGoodsReceiptRegisterResponse,
  IRecordGoodsReceiptPayload,
  IRevisePricesPayload,
  IUploadRequisitionDocumentPayload,
} from './types';
import { mapRequisition } from './mapper';
import {
  mapList,
  mapRequisitionAuditEvent,
  mapRequisitionAuditIntegrity,
  mapRequisitionDocument,
  mapGoodsReceipt,
  mapGoodsReceiptRegisterResponse,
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

export type RequisitionTransition = 'submitted' | 'ordered' | 'draft' | 'cancelled';

export interface IRequisitionReferences {
  company_request_number?: string;
  purchase_order_number?: string;
  supplier?: string;
}

/** Sends only the references the user filled in; omitted keys leave stored values unchanged. */
const compactReferences = (refs?: IRequisitionReferences) =>
  Object.fromEntries(Object.entries(refs ?? {}).filter(([, v]) => typeof v === 'string' && v.trim() !== '').map(([k, v]) => [k, (v as string).trim()]));

/** Everything a lifecycle/receipt change can affect in the drawer. */
const requisitionTags = (requisitionId: number) => [
  { type: 'Requisition' as const, id: requisitionId },
  { type: 'Requisition' as const, id: 'LIST' },
  { type: 'Requisition' as const, id: `items-${requisitionId}` },
  { type: 'Requisition' as const, id: `documents-${requisitionId}` },
  { type: 'Requisition' as const, id: `receipts-${requisitionId}` },
  { type: 'Requisition' as const, id: 'RECEIPTS' },
  { type: 'Requisition' as const, id: `audit-${requisitionId}` },
];

export const requisitionReceivingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    changeRequisitionStatus: build.mutation<
      IRequisition,
      {
        requisitionId: number;
        ifMatch: string;
        toStatus: RequisitionTransition;
        reason?: string;
        references?: IRequisitionReferences;
      }
    >({
      query: ({ requisitionId, ifMatch, toStatus, reason, references }) => ({
        url: `/api/labs/requisitions/${requisitionId}/actions/change-status`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body: { to_status: toStatus, reason: reason ?? '', ...compactReferences(references) },
      }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
    }),

    updateRequisitionReferences: build.mutation<
      IRequisition,
      { requisitionId: number; ifMatch: string; references: IRequisitionReferences; reason?: string }
    >({
      query: ({ requisitionId, ifMatch, references, reason }) => ({
        url: `/api/labs/requisitions/${requisitionId}/actions/update-references`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body: { ...compactReferences(references), reason: reason ?? '' },
      }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
    }),

    getRequisitionDocuments: build.query<IRequisitionDocument[], number>({
      query: (requisitionId) => ({ url: `/api/labs/requisitions/${requisitionId}/documents` }),
      transformResponse: (res: unknown) => mapList(res, mapRequisitionDocument),
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `documents-${requisitionId}` }],
    }),

    uploadRequisitionDocument: build.mutation<IRequisitionDocument, { requisitionId: number; body: IUploadRequisitionDocumentPayload }>({
      query: ({ requisitionId, body }) => {
        const form = new FormData();
        form.append('file', body.file, body.file.name);
        form.append('document_type', body.document_type);
        if (body.reference_number) form.append('reference_number', body.reference_number);
        if (body.document_date) form.append('document_date', body.document_date);
        if (body.description) form.append('description', body.description);
        if (body.receipt_id !== undefined) form.append('receipt_id', String(body.receipt_id));
        return { url: `/api/labs/requisitions/${requisitionId}/documents`, method: 'POST', body: form };
      },
      transformResponse: (res: unknown) => mapRequisitionDocument(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `documents-${requisitionId}` },
        { type: 'Requisition', id: `receipts-${requisitionId}` },
        { type: 'Requisition', id: `audit-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
      ],
    }),

    voidRequisitionDocument: build.mutation<IRequisitionDocument, { requisitionId: number; documentId: number; reason: string }>({
      query: ({ requisitionId, documentId, reason }) => ({
        url: `/api/labs/requisitions/${requisitionId}/documents/${documentId}/actions/void`,
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: unknown) => mapRequisitionDocument(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `documents-${requisitionId}` },
        { type: 'Requisition', id: `audit-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
      ],
    }),

    downloadRequisitionDocument: build.mutation<null, { url: string; filename: string }>({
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

    getGoodsReceiptRegister: build.query<IGoodsReceiptRegisterResponse, IGoodsReceiptRegisterQuery>({
      query: ({ page, page_size, state, q }) => ({
        url: '/api/labs/goods-receipts',
        params: { page, page_size, ...(state ? { state } : {}), ...(q ? { q } : {}) },
      }),
      transformResponse: (res: unknown) => mapGoodsReceiptRegisterResponse(res),
      providesTags: (result) => [
        { type: 'Requisition' as const, id: 'RECEIPTS' },
        ...(result?.data ?? []).map((row) => ({ type: 'Requisition' as const, id: `receipts-${row.requisition.id}` })),
      ],
    }),

    getGoodsReceipts: build.query<IGoodsReceipt[], number>({
      query: (requisitionId) => ({ url: `/api/labs/requisitions/${requisitionId}/receipts` }),
      transformResponse: (res: unknown) => mapList(res, mapGoodsReceipt),
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `receipts-${requisitionId}` }],
    }),

    recordGoodsReceipt: build.mutation<IGoodsReceipt, { requisitionId: number; ifMatch: string; body: IRecordGoodsReceiptPayload }>({
      query: ({ requisitionId, ifMatch, body }) => ({
        url: `/api/labs/requisitions/${requisitionId}/receipts`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body,
      }),
      transformResponse: (res: unknown) => mapGoodsReceipt(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
    }),

    voidGoodsReceipt: build.mutation<IGoodsReceipt, { requisitionId: number; receiptId: number; ifMatch: string; reason: string }>({
      query: ({ requisitionId, receiptId, ifMatch, reason }) => ({
        url: `/api/labs/requisitions/${requisitionId}/receipts/${receiptId}/actions/void`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body: { reason },
      }),
      transformResponse: (res: unknown) => mapGoodsReceipt(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
    }),

    reviseRequisitionPrices: build.mutation<IRequisition, { requisitionId: number; ifMatch: string; body: IRevisePricesPayload }>({
      query: ({ requisitionId, ifMatch, body }) => ({
        url: `/api/labs/requisitions/${requisitionId}/actions/revise-prices`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body: {
          reason: body.reason,
          ...(body.total_amount !== undefined ? { total: wireMoney(body.total_amount, body.currency) } : {}),
          lines: body.lines.map((line) => ({ item_id: line.item_id, unit_price: wireMoney(line.unit_price, body.currency) })),
        },
      }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        ...requisitionTags(requisitionId),
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    getRequisitionAuditEvents: build.query<IRequisitionAuditEvent[], number>({
      query: (requisitionId) => ({ url: `/api/labs/requisitions/${requisitionId}/audit-events` }),
      transformResponse: (res: unknown) => mapList(res, mapRequisitionAuditEvent),
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `audit-${requisitionId}` }],
    }),

    getRequisitionAuditIntegrity: build.query<IRequisitionAuditIntegrity, number>({
      query: (requisitionId) => ({ url: `/api/labs/requisitions/${requisitionId}/audit-integrity` }),
      transformResponse: (res: unknown) => mapRequisitionAuditIntegrity(unwrapData(res)),
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `audit-${requisitionId}` }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetGoodsReceiptRegisterQuery,
  useChangeRequisitionStatusMutation,
  useUpdateRequisitionReferencesMutation,
  useGetRequisitionDocumentsQuery,
  useUploadRequisitionDocumentMutation,
  useVoidRequisitionDocumentMutation,
  useDownloadRequisitionDocumentMutation,
  useGetGoodsReceiptsQuery,
  useRecordGoodsReceiptMutation,
  useVoidGoodsReceiptMutation,
  useReviseRequisitionPricesMutation,
  useGetRequisitionAuditEventsQuery,
  useGetRequisitionAuditIntegrityQuery,
} = requisitionReceivingApi;
