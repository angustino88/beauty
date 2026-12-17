/**
 * Equipment intake endpoints: lifecycle actions, evidence documents, goods receipts (GRN), price revisions and
 * the hash-chained audit trail. State-changing calls send the requisition strong ETag in `If-Match`.
 */
import { baseApi } from '@/shared/lib/api';
import { wireMoney } from './wire.ts';
import { readEveryPage } from './everyPage.ts';
import type {
  IRequisition,
  IRequisitionAuditEvent,
  IRequisitionAuditIntegrity,
  IRequisitionDocument,
  IGoodsReceipt,
  IGoodsReceiptRegisterQuery,
  IGoodsReceiptRegisterResponse,
  IGoodsReceiptRegisterRow,
  IOutstandingLine,
  IRecordGoodsReceiptPayload,
  IRevisePricesPayload,
  LineCloseReason,
  IUploadRequisitionDocumentPayload,
  IAmendOrderPayload,
  IOutstandingLineQuery,
  IOutstandingLineResponse,
  IRecordDeliveryPayload,
  IRequisitionRegisterSummary,
  IApproverCandidate,
} from './types';
import { mapRequisition } from './mapper';
import {
  mapList,
  mapRequisitionAuditEvent,
  mapRequisitionAuditIntegrity,
  mapRequisitionDocument,
  mapGoodsReceipt,
  mapGoodsReceiptRegisterResponse,
  mapGoodsReceiptRegisterRow,
  mapOutstandingLineResponse,
  mapApproverCandidates,
  mapRequisitionRegisterSummary,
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
  { type: 'Requisition' as const, id: 'SUMMARY' },
  { type: 'Requisition' as const, id: 'OUTSTANDING' },
];

const postAction = (requisitionId: number, action: string, ifMatch: string, body: unknown) => ({
  url: `/api/labs/requisitions/${requisitionId}/actions/${action}`,
  method: 'POST',
  headers: { 'If-Match': ifMatch },
  body,
});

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
        /** The company's order (ordered) or the correction record (cancel / return a sent request). */
        documentIds?: number[];
      }
    >({
      query: ({ requisitionId, ifMatch, toStatus, reason, references, documentIds }) => ({
        url: `/api/labs/requisitions/${requisitionId}/actions/change-status`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body: {
          to_status: toStatus,
          reason: reason ?? '',
          ...compactReferences(references),
          ...(documentIds?.length ? { document_ids: documentIds } : {}),
        },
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

    voidRequisitionDocument: build.mutation<
      IRequisitionDocument,
      { requisitionId: number; documentId: number; reason: string; documentIds: number[] }
    >({
      query: ({ requisitionId, documentId, reason, documentIds }) => ({
        url: `/api/labs/requisitions/${requisitionId}/documents/${documentId}/actions/void`,
        method: 'POST',
        body: { reason, document_ids: documentIds },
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

    /** Every goods receipt matching the filters, for the received-date filter. */
    getEveryGoodsReceipt: build.query<IGoodsReceiptRegisterRow[], Omit<IGoodsReceiptRegisterQuery, 'page' | 'page_size'>>({
      async queryFn({ state, q, receivable }, _api, _extra, fetchWithBQ) {
        return readEveryPage<IGoodsReceiptRegisterRow>(
          fetchWithBQ,
          '/api/labs/goods-receipts',
          { ...(state ? { state } : {}), ...(q ? { q } : {}), ...(receivable ? { receivable: 'true' } : {}) },
          (raw, page, pageSize) => {
            const mapped = mapGoodsReceiptRegisterResponse(raw);
            return { rows: mapped.data, count: mapped.count, hasNext: page * pageSize < mapped.count };
          },
        );
      },
      providesTags: (result) => [
        { type: 'Requisition' as const, id: 'RECEIPTS' },
        ...(result ?? []).map((row) => ({ type: 'Requisition' as const, id: `receipts-${row.requisition.id}` })),
      ],
    }),

    getGoodsReceiptRegister: build.query<IGoodsReceiptRegisterResponse, IGoodsReceiptRegisterQuery>({
      query: ({ page, page_size, state, q, receivable }) => ({
        url: '/api/labs/goods-receipts',
        params: {
          page,
          page_size,
          ...(state ? { state } : {}),
          ...(q ? { q } : {}),
          ...(receivable ? { receivable: 'true' } : {}),
        },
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

    voidGoodsReceipt: build.mutation<
      IGoodsReceipt,
      { requisitionId: number; receiptId: number; ifMatch: string; reason: string; documentIds: number[] }
    >({
      query: ({ requisitionId, receiptId, ifMatch, reason, documentIds }) => ({
        url: `/api/labs/requisitions/${requisitionId}/receipts/${receiptId}/actions/void`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body: { reason, document_ids: documentIds },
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
          document_ids: body.document_ids,
        },
      }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        ...requisitionTags(requisitionId),
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    getRequisitionRegisterSummary: build.query<
      IRequisitionRegisterSummary,
      { shared_with_me?: boolean; q?: string; source_department?: number; source_group?: number }
    >({
      query: ({ shared_with_me, q, source_department, source_group }) => ({
        url: '/api/labs/requisitions/summary',
        params: {
          ...(shared_with_me ? { shared_with_me: 'true' } : {}),
          ...(q?.trim() ? { q: q.trim() } : {}),
          ...(source_department ? { source_department } : {}),
          ...(source_group ? { source_group } : {}),
        },
      }),
      transformResponse: (res: unknown) => mapRequisitionRegisterSummary(res),
      providesTags: [
        { type: 'Requisition', id: 'SUMMARY' },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    /** Every outstanding line matching the filters, for the required-date filter. */
    getEveryOutstandingLine: build.query<IOutstandingLine[], Omit<IOutstandingLineQuery, 'page' | 'page_size'>>({
      async queryFn({ q, overdue, requisition_id, receivable }, _api, _extra, fetchWithBQ) {
        return readEveryPage<IOutstandingLine>(
          fetchWithBQ,
          '/api/labs/requisition-lines/outstanding',
          {
            ...(q?.trim() ? { q: q.trim() } : {}),
            ...(overdue ? { overdue: 'true' } : {}),
            ...(requisition_id ? { requisition_id } : {}),
            ...(receivable ? { receivable: 'true' } : {}),
          },
          (raw, page, pageSize) => {
            const mapped = mapOutstandingLineResponse(raw);
            return { rows: mapped.data, count: mapped.count, hasNext: page * pageSize < mapped.count };
          },
        );
      },
      providesTags: (result) => [
        { type: 'Requisition' as const, id: 'OUTSTANDING' },
        ...(result ?? []).map((row) => ({ type: 'Requisition' as const, id: row.requisition.id })),
      ],
    }),

    getOutstandingLines: build.query<IOutstandingLineResponse, IOutstandingLineQuery>({
      query: ({ page, page_size, q, overdue, requisition_id, receivable }) => ({
        url: '/api/labs/requisition-lines/outstanding',
        params: {
          page,
          page_size,
          ...(q?.trim() ? { q: q.trim() } : {}),
          ...(overdue ? { overdue: 'true' } : {}),
          ...(requisition_id ? { requisition_id } : {}),
          ...(receivable ? { receivable: 'true' } : {}),
        },
      }),
      transformResponse: (res: unknown) => mapOutstandingLineResponse(res),
      providesTags: (result) => [
        { type: 'Requisition' as const, id: 'OUTSTANDING' },
        ...(result?.data ?? []).map((row) => ({ type: 'Requisition' as const, id: row.requisition.id })),
      ],
    }),

    closeRemainingQuantity: build.mutation<
      IRequisition,
      {
        requisitionId: number;
        ifMatch: string;
        reason: string;
        reasonCode: LineCloseReason;
        /** Lines to close; empty closes every line still expecting units. */
        itemIds?: number[];
        documentIds: number[];
      }
    >({
      query: ({ requisitionId, ifMatch, reason, reasonCode, itemIds, documentIds }) =>
        postAction(requisitionId, 'close-remaining', ifMatch, {
          reason,
          reason_code: reasonCode,
          item_ids: itemIds ?? [],
          document_ids: documentIds,
        }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
    }),

    replaceRequisitionLine: build.mutation<
      IRequisition,
      {
        requisitionId: number;
        itemId: number;
        ifMatch: string;
        currency: string;
        reason: string;
        reasonCode: LineCloseReason;
        replacement: { description: string; quantity: number; unit_price: string; purpose: string; unit?: string; notes?: string };
        documentIds: number[];
      }
    >({
      query: ({ requisitionId, itemId, ifMatch, currency, reason, reasonCode, replacement, documentIds }) => ({
        url: `/api/labs/requisitions/${requisitionId}/items/${itemId}/actions/replace`,
        method: 'POST',
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
        body: {
          reason,
          reason_code: reasonCode,
          replacement: { ...replacement, unit_price: wireMoney(replacement.unit_price, currency) },
          document_ids: documentIds,
        },
      }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        ...requisitionTags(requisitionId),
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    releaseResourceAllocation: build.mutation<
      null,
      { requisitionId: number; requisitionItemId: number; allocationId: number; reason: string; documentIds: number[] }
    >({
      query: ({ requisitionItemId, allocationId, reason, documentIds }) => ({
        url: `/api/labs/requisition-items/${requisitionItemId}/resources/${allocationId}/actions/release`,
        method: 'POST',
        body: { reason, document_ids: documentIds },
      }),
      transformResponse: () => null,
      invalidatesTags: (_res, _err, { requisitionId, requisitionItemId }) => [
        ...requisitionTags(requisitionId),
        { type: 'Requisition', id: `resources-${requisitionItemId}` },
      ],
    }),

    recordDelivery: build.mutation<IGoodsReceipt[], IRecordDeliveryPayload>({
      query: ({ proof, proof_type, ...delivery }) => {
        // One multipart call: the delivery as JSON text and its proof, filed on every requisition server-side.
        const form = new FormData();
        form.append('delivery', JSON.stringify(delivery));
        form.append('file', proof, proof.name);
        form.append('document_type', proof_type);
        return { url: '/api/labs/goods-receipts/actions/record-delivery', method: 'POST', body: form };
      },
      transformResponse: (res: unknown) => mapList(res, mapGoodsReceiptRegisterRow),
      invalidatesTags: (_res, _err, body) => body.parts.flatMap((part) => requisitionTags(part.requisition_id)),
    }),

    recordLoanReturn: build.mutation<
      IRequisition,
      { requisitionId: number; ifMatch: string; returnedAt: string; documentIds: number[]; notes?: string }
    >({
      query: ({ requisitionId, ifMatch, returnedAt, documentIds, notes }) =>
        postAction(requisitionId, 'record-return', ifMatch, {
          returned_at: returnedAt,
          document_ids: documentIds,
          notes: notes ?? '',
        }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
    }),

    amendRequisitionOrder: build.mutation<
      IRequisition,
      { requisitionId: number; ifMatch: string; currency: string; body: IAmendOrderPayload }
    >({
      query: ({ requisitionId, ifMatch, currency, body }) =>
        postAction(requisitionId, 'amend-order', ifMatch, {
          reason: body.reason,
          lines: body.lines,
          new_lines: body.new_lines.map((line) => ({ ...line, unit_price: wireMoney(line.unit_price, currency) })),
          document_ids: body.document_ids,
        }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        ...requisitionTags(requisitionId),
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    getApproverCandidates: build.query<IApproverCandidate[], { requisitionId: number; q?: string }>({
      query: ({ requisitionId, q }) => ({
        url: `/api/labs/requisitions/${requisitionId}/approver-candidates`,
        params: q?.trim() ? { q: q.trim() } : undefined,
      }),
      transformResponse: (res: unknown) => mapApproverCandidates(res),
      keepUnusedDataFor: 30,
    }),

    requestRequisitionApproval: build.mutation<
      IRequisition,
      { requisitionId: number; ifMatch: string; approverIds: number[]; note?: string }
    >({
      query: ({ requisitionId, ifMatch, approverIds, note }) =>
        postAction(requisitionId, 'request-approval', ifMatch, { approver_ids: approverIds, note: note ?? '' }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
    }),

    decideRequisitionApproval: build.mutation<
      IRequisition,
      { requisitionId: number; ifMatch: string; decision: 'approve' | 'reject'; reason?: string }
    >({
      query: ({ requisitionId, ifMatch, decision, reason }) =>
        postAction(requisitionId, decision, ifMatch, { reason: reason ?? '' }),
      transformResponse: (res: unknown) => mapRequisition(unwrapData(res)),
      invalidatesTags: (_res, _err, { requisitionId }) => requisitionTags(requisitionId),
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
  useGetEveryGoodsReceiptQuery,
  useGetEveryOutstandingLineQuery,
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
  useGetRequisitionRegisterSummaryQuery,
  useGetOutstandingLinesQuery,
  useLazyGetOutstandingLinesQuery,
  useCloseRemainingQuantityMutation,
  useReplaceRequisitionLineMutation,
  useReleaseResourceAllocationMutation,
  useRecordDeliveryMutation,
  useRecordLoanReturnMutation,
  useAmendRequisitionOrderMutation,
  useGetApproverCandidatesQuery,
  useRequestRequisitionApprovalMutation,
  useDecideRequisitionApprovalMutation,
} = requisitionReceivingApi;
