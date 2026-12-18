import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { baseApi } from '@/shared/lib/api';
import { collectPages } from './pagedList.ts';
import { readEveryPage } from './everyPage.ts';
import { toRequisitionAllocationWire, toRequisitionLineWire, toRequisitionTransactionWire, toRequisitionWire } from './wire.ts';
import type {
  CollaboratorRole,
  ICollaboratorCandidate,
  ICreateRequisitionItemPayload,
  ICreateRequisitionPayload,
  ICreateRequisitionTransactionPayload,
  IAllocateResourcePayload,
  IRequisition,
  ISourceUnit,
  IUserRef,
  IRequisitionItem,
  IRequisitionItemResource,
  IRequisitionListResponse,
  IRequisitionPriority,
  IRequisitionQueryParams,
  IRequisitionCollaborators,
  IRequisitionPresence,
  IRequisitionTransaction,
  IUpdateRequisitionDraftHeaderPayload,
  IUpdateRequisitionItemPayload,
  SheetField,
  ILineChangesResult,
  ILineCellChange,
} from './types';
import type { BatchBody } from './sheetSync';
import { mapUserRef } from './receivingMapper';
import {
  mapCollaboratorCandidates,
  mapRequisition,
  mapSourceUnits,
  mapRequisitionCollaborators,
  mapRequisitionPresence,
  mapLineChangesResult,
  mapLineCellChanges,
  mapRequisitionItem,
  mapRequisitionItemListResponse,
  mapRequisitionItemResource,
  mapRequisitionItemResourceListResponse,
  mapRequisitionListResponse,
  mapRequisitionPriorityListResponse,
  mapRequisitionTransaction,
  mapRequisitionTransactionListResponse,
} from './mapper';

const DATE_RANGE_KEYS = ['request_date_after', 'request_date_before', 'needed_by_date_after', 'needed_by_date_before'] as const;

/** The register's day windows, only the bounds that are set. */
const dateRangeParams = (params: Pick<IRequisitionQueryParams, (typeof DATE_RANGE_KEYS)[number]>) =>
  Object.fromEntries(DATE_RANGE_KEYS.flatMap((key) => (params[key] ? [[key, params[key]]] : [])));

export const requisitionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Every requisition matching the filters (no paging): the register filters and sorts these by date and amount. */
    getEveryRequisition: build.query<IRequisition[], Omit<IRequisitionQueryParams, 'page' | 'page_size'>>({
      async queryFn(params, _api, _extra, fetchWithBQ) {
        return readEveryPage<IRequisition>(
          fetchWithBQ,
          '/api/labs/requisitions',
          {
            ...(params.shared_with_me ? { shared_with_me: 'true' } : {}),
            ...(params.status ? { status: params.status } : {}),
            ...(params.q?.trim() ? { q: params.q.trim() } : {}),
            ...(params.overdue ? { overdue: 'true' } : {}),
            ...(params.source_department ? { source_department: params.source_department } : {}),
            ...(params.source_group ? { source_group: params.source_group } : {}),
            ...(params.source_user ? { source_user: params.source_user } : {}),
            ...dateRangeParams(params),
          },
          (raw) => {
            const mapped = mapRequisitionListResponse(raw);
            return { rows: mapped.data, count: mapped.pagination.count, hasNext: Boolean(mapped.pagination.next) };
          },
        );
      },
      providesTags: (result) => [
        ...(result ?? []).map(({ id }) => ({ type: 'Requisition' as const, id })),
        { type: 'Requisition' as const, id: 'LIST' },
      ],
    }),

    getRequisitions: build.query<IRequisitionListResponse, IRequisitionQueryParams | void>({
      query: (params) => ({
        url: '/api/labs/requisitions',
        params: {
          page: params?.page ?? 1,
          page_size: params?.page_size ?? 10,
          ...(params?.shared_with_me ? { shared_with_me: 'true' } : {}),
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.q?.trim() ? { q: params.q.trim() } : {}),
          ...(params?.overdue ? { overdue: 'true' } : {}),
          ...(params?.ordering ? { ordering: params.ordering } : {}),
          ...(params?.source_department ? { source_department: params.source_department } : {}),
          ...(params?.source_group ? { source_group: params.source_group } : {}),
          ...(params?.source_user ? { source_user: params.source_user } : {}),
          ...dateRangeParams(params ?? {}),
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

    /** Active departments with their active groups: where an internal transfer can come from. */
    getRequisitionSourceUnits: build.query<ISourceUnit[], void>({
      query: () => ({ url: '/api/labs/requisitions/source-units' }),
      transformResponse: (res: unknown) => mapSourceUnits(res),
      keepUnusedDataFor: 300,
    }),

    /** Active Lab Mango users a transfer can come from (at most 20 matches). */
    getRequisitionSourcePeople: build.query<IUserRef[], string>({
      query: (q) => ({ url: '/api/labs/requisitions/source-people', params: q.trim() ? { q: q.trim() } : undefined }),
      transformResponse: (res: unknown) => {
        const rows = (res as { data?: unknown })?.data ?? res;
        return Array.isArray(rows)
          ? rows.flatMap((row) => {
              const person = mapUserRef(row);
              return person ? [person] : [];
            })
          : [];
      },
      keepUnusedDataFor: 120,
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

    /** A new draft from an existing requisition (a repeat order): same header and lines, replaced lines left out. */
    duplicateRequisition: build.mutation<IRequisition, number>({
      query: (requisitionId) => ({
        url: `/api/labs/requisitions/${requisitionId}/actions/duplicate`,
        method: 'POST',
        body: {},
      }),
      transformResponse: (res: unknown) => mapRequisition((res as { data?: unknown })?.data ?? res),
      invalidatesTags: [
        { type: 'Requisition', id: 'LIST' },
        { type: 'Requisition', id: 'SUMMARY' },
      ],
    }),

    updateRequisitionDraftHeader: build.mutation<
      IRequisition,
      { requisitionId: number; body: IUpdateRequisitionDraftHeaderPayload; ifMatch?: string }
    >({
      query: ({ requisitionId, body, ifMatch }) => ({
        url: `/api/labs/requisitions/${requisitionId}/draft`,
        method: 'PATCH',
        // No wildcard: a draft write must name the version it edited (the backend refuses `*`).
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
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
        // No wildcard: a draft write must name the version it edited (the backend refuses `*`).
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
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
        // No wildcard: a draft write must name the version it edited (the backend refuses `*`).
        headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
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

    /** Every line of one requisition (at most 500, unpaginated): the sheet and the Excel export need them all. */
    /**
     * Every line of a requisition, read page by page (the list serves at most 100 per page). The drawer, the
     * receive dialog, amendments and close-remaining need all of them, not the first page.
     */
    getEveryRequisitionItem: build.query<
      { data: IRequisitionItem[]; pagination: IRequisitionListResponse['pagination'] },
      number
    >({
      async queryFn(requisitionId, _api, _extra, fetchWithBQ) {
        try {
          const { rows, count } = await collectPages(async (page, pageSize) => {
            const result = await fetchWithBQ({
              url: `/api/labs/requisitions/${requisitionId}/items`,
              params: { page, page_size: pageSize },
            });
            if (result.error) throw new PageError(result.error);
            const mapped = mapRequisitionItemListResponse(result.data);
            return { rows: mapped.data, count: mapped.pagination.count, hasNext: Boolean(mapped.pagination.next) };
          });
          return {
            data: { data: rows, pagination: { count, page: 1, page_size: rows.length, next: null, previous: null } },
          };
        } catch (err) {
          if (err instanceof PageError) return { error: err.error };
          throw err;
        }
      },
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `items-${requisitionId}` }],
    }),

    getAllRequisitionLines: build.query<IRequisitionItem[], number>({
      query: (requisitionId) => ({ url: `/api/labs/requisitions/${requisitionId}/items/draft` }),
      transformResponse: (res: unknown) => {
        const rows = (res as { data?: unknown })?.data ?? res;
        return Array.isArray(rows) ? rows.map(mapRequisitionItem) : [];
      },
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `items-${requisitionId}` }],
      keepUnusedDataFor: 0,
    }),

    /** Who last changed each cell of the lines; refetched together with the lines. */
    getRequisitionLineCellChanges: build.query<ILineCellChange[], number>({
      query: (requisitionId) => ({ url: `/api/labs/requisitions/${requisitionId}/line-cell-changes` }),
      transformResponse: (res: unknown) => mapLineCellChanges(res),
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `items-${requisitionId}` }],
      keepUnusedDataFor: 0,
    }),

    getRequisitionLine: build.query<IRequisitionItem, { requisitionId: number; itemId: number }>({
      query: ({ requisitionId, itemId }) => ({ url: `/api/labs/requisitions/${requisitionId}/items/${itemId}` }),
      transformResponse: (res: unknown) => mapRequisitionItem((res as { data?: unknown })?.data ?? res),
      keepUnusedDataFor: 0,
    }),

    getRequisitionCollaborators: build.query<IRequisitionCollaborators, number>({
      query: (requisitionId) => ({ url: `/api/labs/requisitions/${requisitionId}/collaborators` }),
      transformResponse: (res: unknown) => mapRequisitionCollaborators(res),
      providesTags: (_res, _err, requisitionId) => [{ type: 'Requisition', id: `collaborators-${requisitionId}` }],
    }),

    getCollaboratorCandidates: build.query<ICollaboratorCandidate[], { requisitionId: number; q?: string }>({
      query: ({ requisitionId, q }) => ({
        url: `/api/labs/requisitions/${requisitionId}/collaborator-candidates`,
        params: q ? { q } : undefined,
      }),
      transformResponse: (res: unknown) => mapCollaboratorCandidates(res),
      providesTags: (_res, _err, { requisitionId }) => [{ type: 'Requisition', id: `collaborators-${requisitionId}` }],
    }),

    setRequisitionCollaborator: build.mutation<void, { requisitionId: number; userId: number; role: CollaboratorRole }>({
      query: ({ requisitionId, userId, role }) => ({
        url: `/api/labs/requisitions/${requisitionId}/collaborators/${userId}`,
        method: 'PUT',
        body: { role },
      }),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `collaborators-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    removeRequisitionCollaborator: build.mutation<void, { requisitionId: number; userId: number }>({
      query: ({ requisitionId, userId }) => ({
        url: `/api/labs/requisitions/${requisitionId}/collaborators/${userId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `collaborators-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    /** The sheet's writes: many line edits, new lines and removals in one transaction, each on its own version. */
    applyRequisitionLineChanges: build.mutation<ILineChangesResult, { requisitionId: number; body: BatchBody }>({
      query: ({ requisitionId, body }) => ({
        url: `/api/labs/requisitions/${requisitionId}/actions/apply-line-changes`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: unknown) => mapLineChangesResult(res),
      invalidatesTags: (_res, _err, { requisitionId }) => [
        { type: 'Requisition', id: `items-${requisitionId}` },
        { type: 'Requisition', id: requisitionId },
        { type: 'Requisition', id: 'LIST' },
      ],
    }),

    /** Heartbeat while a requisition is open; never invalidates (the caller refetches on a version change). */
    reportRequisitionPresence: build.mutation<
      IRequisitionPresence,
      {
        requisitionId: number;
        editing?: { itemId: number; field: SheetField; typing: boolean } | null;
        leaving?: boolean;
      }
    >({
      query: ({ requisitionId, editing, leaving }) => ({
        url: `/api/labs/requisitions/${requisitionId}/actions/report-presence`,
        method: 'POST',
        body: {
          editing_item_id: editing?.itemId ?? null,
          editing_field: editing?.field ?? null,
          is_typing: editing?.typing ?? false,
          ...(leaving ? { leaving: true } : {}),
        },
      }),
      transformResponse: (res: unknown) => mapRequisitionPresence(res),
    }),
  }),
  overrideExisting: false,
});

/** Carries a failed page's error out of `collectPages`, so the query reports it like any other request. */
class PageError {
  readonly error: FetchBaseQueryError;

  constructor(error: FetchBaseQueryError) {
    this.error = error;
  }
}

export const {
  useGetRequisitionsQuery,
  useGetEveryRequisitionQuery,
  useGetRequisitionByIdQuery,
  useGetRequisitionSourceUnitsQuery,
  useGetRequisitionSourcePeopleQuery,
  useLazyGetRequisitionByIdQuery,
  useGetRequisitionPrioritiesQuery,
  useCreateRequisitionMutation,
  useDuplicateRequisitionMutation,
  useUpdateRequisitionDraftHeaderMutation,
  useGetRequisitionItemsQuery,
  useGetEveryRequisitionItemQuery,
  useLazyGetEveryRequisitionItemQuery,
  useCreateRequisitionItemMutation,
  useUpdateRequisitionItemMutation,
  useDeleteRequisitionItemMutation,
  useGetRequisitionTransactionsQuery,
  useCreateRequisitionTransactionMutation,
  useGetRequisitionItemResourcesQuery,
  useCreateRequisitionItemResourceMutation,
  useLazyGetRequisitionLineQuery,
  useLazyGetAllRequisitionLinesQuery,
  useGetAllRequisitionLinesQuery,
  useGetRequisitionLineCellChangesQuery,
  useGetRequisitionCollaboratorsQuery,
  useGetCollaboratorCandidatesQuery,
  useSetRequisitionCollaboratorMutation,
  useRemoveRequisitionCollaboratorMutation,
  useReportRequisitionPresenceMutation,
  useApplyRequisitionLineChangesMutation,
} = requisitionApi;
