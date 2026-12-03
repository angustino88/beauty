import { baseApi } from '@/shared/lib/api';
import { toRequisitionAllocationWire, toRequisitionLineWire, toRequisitionTransactionWire, toRequisitionWire } from './wire.ts';
import type {
  ICreateRequisitionItemPayload,
  ICreateRequisitionPayload,
  ICreateRequisitionTransactionPayload,
  IAllocateResourcePayload,
  IRequisition,
  IRequisitionItem,
  IRequisitionItemResource,
  IRequisitionListResponse,
  IRequisitionPriority,
  IRequisitionQueryParams,
  IRequisitionTransaction,
  IUpdateRequisitionDraftHeaderPayload,
  IUpdateRequisitionItemPayload,
} from './types';
import {
  mapRequisition,
  mapRequisitionItem,
  mapRequisitionItemListResponse,
  mapRequisitionItemResource,
  mapRequisitionItemResourceListResponse,
  mapRequisitionListResponse,
  mapRequisitionPriorityListResponse,
  mapRequisitionTransaction,
  mapRequisitionTransactionListResponse,
} from './mapper';

export const requisitionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getRequisitions: build.query<IRequisitionListResponse, IRequisitionQueryParams | void>({
      query: (params) => ({
        url: '/api/labs/requisitions',
        params: {
          page: params?.page ?? 1,
          page_size: params?.page_size ?? 10,
        },
      }),
      transformResponse: (res: unknown) => mapRequisitionListResponse(res),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Requisition' as const, id })),
              { type: 'Requisition' as const, id: 'LIST' },
            ]
          : [{ type: 'Requisition' as const, id: 'LIST' }],
    }),

    getRequisitionById: build.query<IRequisition, number>({
      query: (requisitionId) => ({
        url: `/api/labs/requisitions/${requisitionId}`,
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res as { data?: unknown })?.data ?? res;
        return mapRequisition(envelope);
      },
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: requisitionId }],
    }),

    getRequisitionPriorities: build.query<IRequisitionPriority[], void>({
      query: () => ({
        url: '/api/labs/requisition-priorities',
      }),
      transformResponse: (res: unknown) => mapRequisitionPriorityListResponse(res),
    }),

    createRequisition: build.mutation<IRequisition, ICreateRequisitionPayload>({
      query: (body) => ({
        url: '/api/labs/requisitions',
        method: 'POST',
        body: toRequisitionWire(body),
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res as { data?: unknown })?.data ?? res;
        return mapRequisition(envelope);
      },
      invalidatesTags: [
        { type: 'Requisition', id: 'LIST' },
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    updateRequisitionDraftHeader: build.mutation<
      IRequisition,
      { requisitionId: number; body: IUpdateRequisitionDraftHeaderPayload; ifMatch?: string }
    >({
      query: ({ requisitionId, body, ifMatch }) => ({
        url: `/api/labs/requisitions/${requisitionId}/draft`,
        method: 'PATCH',
        headers: {
          'If-Match': ifMatch || '*',
        },
        body: toRequisitionWire(body),
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res as { data?: unknown })?.data ?? res;
        return mapRequisition(envelope);
      },
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    getRequisitionItems: build.query<
      { data: IRequisitionItem[]; pagination: IRequisitionListResponse['pagination'] },
      { requisitionId: number; page?: number; pageSize?: number }
    >({
      query: ({ requisitionId, page = 1, pageSize = 50 }) => ({
        url: `/api/labs/requisitions/${requisitionId}/items`,
        params: { page, page_size: pageSize },
      }),
      transformResponse: (res: unknown) => mapRequisitionItemListResponse(res),
      providesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `items-${requisitionId}` },
      ],
    }),

    createRequisitionItem: build.mutation<
      IRequisitionItem,
      { requisitionId: number; body: ICreateRequisitionItemPayload }
    >({
      query: ({ requisitionId, body }) => ({
        url: `/api/labs/requisitions/${requisitionId}/items`,
        method: 'POST',
        body: toRequisitionLineWire(body),
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res as { data?: unknown })?.data ?? res;
        return mapRequisitionItem(envelope);
      },
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `items-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    updateRequisitionItem: build.mutation<
      IRequisitionItem,
      { requisitionId: number; itemId: number; body: IUpdateRequisitionItemPayload; ifMatch?: string }
    >({
      query: ({ requisitionId, itemId, body, ifMatch }) => ({
        url: `/api/labs/requisitions/${requisitionId}/items/${itemId}`,
        method: 'PATCH',
        headers: {
          'If-Match': ifMatch || '*',
        },
        body: toRequisitionLineWire(body),
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res as { data?: unknown })?.data ?? res;
        return mapRequisitionItem(envelope);
      },
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `items-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    deleteRequisitionItem: build.mutation<
      void,
      { requisitionId: number; itemId: number; ifMatch?: string }
    >({
      query: ({ requisitionId, itemId, ifMatch }) => ({
        url: `/api/labs/requisitions/${requisitionId}/items/${itemId}`,
        method: 'DELETE',
        headers: {
          'If-Match': ifMatch || '*',
        },
      }),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `items-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    getRequisitionTransactions: build.query<
      { data: IRequisitionTransaction[]; pagination: IRequisitionListResponse['pagination'] },
      { requisitionId: number; page?: number; pageSize?: number }
    >({
      query: ({ requisitionId, page = 1, pageSize = 50 }) => ({
        url: `/api/labs/requisitions/${requisitionId}/transactions`,
        params: { page, page_size: pageSize },
      }),
      transformResponse: (res: unknown) => mapRequisitionTransactionListResponse(res),
      providesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `transactions-${requisitionId}` },
      ],
    }),

    createRequisitionTransaction: build.mutation<
      IRequisitionTransaction,
      { requisitionId: number; body: ICreateRequisitionTransactionPayload }
    >({
      query: ({ requisitionId, body }) => ({
        url: `/api/labs/requisitions/${requisitionId}/transactions`,
        method: 'POST',
        body: toRequisitionTransactionWire(body),
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res as { data?: unknown })?.data ?? res;
        return mapRequisitionTransaction(envelope);
      },
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `transactions-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    getRequisitionItemResources: build.query<
      { data: IRequisitionItemResource[]; pagination: IRequisitionListResponse['pagination'] },
      { requisitionItemId: number; page?: number; pageSize?: number }
    >({
      query: ({ requisitionItemId, page = 1, pageSize = 50 }) => ({
        url: `/api/labs/requisition-items/${requisitionItemId}/resources`,
        params: { page, page_size: pageSize },
      }),
      transformResponse: (res: unknown) => mapRequisitionItemResourceListResponse(res),
      providesTags: (_res, _err, { requisitionItemId }) => [
        { type: 'Requisition', id: `resources-${requisitionItemId}` },
      ],
    }),

    createRequisitionItemResource: build.mutation<
      IRequisitionItemResource,
      { requisitionItemId: number; body: IAllocateResourcePayload }
    >({
      query: ({ requisitionItemId, body }) => ({
        url: `/api/labs/requisition-items/${requisitionItemId}/resources`,
        method: 'POST',
        body: toRequisitionAllocationWire(body),
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res as { data?: unknown })?.data ?? res;
        return mapRequisitionItemResource(envelope);
      },
      invalidatesTags: (_res, _err, { requisitionItemId }) => [
        { type: 'Requisition', id: `resources-${requisitionItemId}` },
        // Allocations change per-line and requisition receiving counters and append an audit event.
        { type: 'Requisition', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRequisitionsQuery,
  useGetRequisitionByIdQuery,
  useGetRequisitionPrioritiesQuery,
  useCreateRequisitionMutation,
  useUpdateRequisitionDraftHeaderMutation,
  useGetRequisitionItemsQuery,
  useCreateRequisitionItemMutation,
  useUpdateRequisitionItemMutation,
  useDeleteRequisitionItemMutation,
  useGetRequisitionTransactionsQuery,
  useCreateRequisitionTransactionMutation,
  useGetRequisitionItemResourcesQuery,
  useCreateRequisitionItemResourceMutation,
} = requisitionApi;
