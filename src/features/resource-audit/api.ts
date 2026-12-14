import { baseApi } from '@/shared/lib/api';
import type {
  AllResourceAuditListSerializersResourceAuditItemPaginatedResponseRead,
  AuditCatalogResponseRead,
  AuditScopeKindEnum,
  AuditScopePreviewDetailSerializersAuditScopePreviewDetailResponseRead,
  AuditScopePreviewRead,
  AuditSessionActionRequest,
  AuditSessionCancelActionSerializersAuditSessionDetailResponseRead,
  AuditSessionCompleteActionSerializersAuditSessionDetailResponseRead,
  AuditSessionCreateSerializersAuditSessionDetailResponseRead,
  AuditSessionDetailSerializersAuditSessionDetailResponseRead,
  AuditSessionItemListSerializersAuditSessionItemPaginatedResponseRead,
  AuditSessionListSerializersAuditSessionPaginatedResponseRead,
  AuditSessionRead,
  AuditSessionScanCreateSerializersAuditSessionScanResponseDetailResponseRead,
  AuditSessionScanResponseRead,
  AuditSessionSummaryDetailSerializersAuditSessionSummaryDetailResponseRead,
  AuditSessionSummaryRead,
  CreateAuditSessionRequest,
  PatchedUpdateAuditSessionRequest,
  PatchedUpdateResourceAuditRequest,
  RecordResourceAuditRequest,
  RecordSessionScanRequest,
  ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead,
  ResourceAuditItemRead,
  ResourceAuditListByUidSerializersResourceAuditItemPaginatedResponseRead,
  ResourceLookupMatchRead,
  ResourceLookupSerializersResourceLookupMatchListResponseRead,
} from '@/shared/api/generated/api';

/** Server-side maximum `page_size` for list endpoints (larger values are rejected with 400). */
export const API_PAGE_SIZE_MAX = 100;
export const AUDIT_CATALOG_PAGE_SIZE_MAX = API_PAGE_SIZE_MAX;
/** 5,000-item session cap / 100 per page. */
const MAX_SESSION_ITEM_PAGES = 50;

export interface AuditCatalogPageArgs {
  /** Send cursor alone on follow-up pages; backend rejects cursor combined with changed_since/page_size. */
  cursor?: string;
  changedSince?: string;
  pageSize?: number;
}

export interface AuditListQueryArgs {
  q?: string;
  resourceType?: string;
  result?: string;
  auditorId?: number;
  sessionId?: number;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface RecordAuditByUidArgs {
  uid: string;
  body: RecordResourceAuditRequest;
  idempotencyKey: string;
}

export interface RecordAuditByUidResult {
  audit: ResourceAuditItemRead;
  replayed: boolean;
}

export interface AuditScopePreviewQueryArgs {
  scopeKind: AuditScopeKindEnum;
  rootBuildingId?: number | null;
  rootRoomId?: number | null;
  rootStationId?: number | null;
  rootBenchId?: number | null;
  includeDescendants?: boolean;
  includeLicenses?: boolean;
  resourceTypes?: string[];
  departmentId?: number | null;
  groupId?: number | null;
  ownerId?: number | null;
  equipmentCategoryId?: number | null;
  equipmentKindId?: number | null;
  benchGroupId?: number | null;
  licenseCategoryId?: number | null;
  includeInactive?: boolean;
  resourceUids?: string[];
  sourceSessionId?: number | null;
}

export interface AuditSessionListQueryArgs {
  status?: 'in_progress' | 'completed' | 'cancelled';
  scopeKind?: AuditScopeKindEnum;
  startedById?: number;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditSessionItemsQueryArgs {
  sessionId: number;
  membership?: 'expected' | 'unexpected';
  status?: 'pending' | 'pass' | 'fail' | 'missing' | 'not_assessed';
  resourceType?: 'equipment' | 'bench' | 'station' | 'room' | 'license';
  parentUid?: string;
  q?: string;
}

export interface CreateAuditSessionArgs {
  body: CreateAuditSessionRequest;
  idempotencyKey?: string;
}

export interface CreateAuditSessionResult {
  session: AuditSessionRead;
  replayed: boolean;
}

export interface RecordSessionScanArgs {
  sessionId: number;
  body: RecordSessionScanRequest;
  idempotencyKey: string;
}

export interface RecordSessionScanResult extends AuditSessionScanResponseRead {
  replayed: boolean;
}

function readReplayedHeader(meta: unknown): boolean {
  const response = (meta as { response?: Response } | undefined)?.response;
  return response?.headers?.get('Idempotency-Replayed')?.toLowerCase() === 'true';
}

export const resourceAuditApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAuditCatalogPage: build.query<AuditCatalogResponseRead, AuditCatalogPageArgs>({
      query: ({ cursor, changedSince, pageSize }) => {
        if (cursor) {
          return { url: '/api/labs/audit-catalog', params: { cursor } };
        }
        return {
          url: '/api/labs/audit-catalog',
          params: {
            changed_since: changedSince || undefined,
            page_size: Math.min(pageSize ?? AUDIT_CATALOG_PAGE_SIZE_MAX, AUDIT_CATALOG_PAGE_SIZE_MAX),
          },
        };
      },
    }),

    lookupAuditResources: build.query<
      ResourceLookupMatchRead[],
      { q: string; types?: string; limit?: number }
    >({
      query: ({ q, types, limit = 10 }) => ({
        url: '/api/labs/resources/lookup',
        params: { q, types: types || undefined, limit },
      }),
      transformResponse: (
        res: ResourceLookupSerializersResourceLookupMatchListResponseRead,
      ) => res?.data ?? [],
    }),

    getResourceAuditsByUid: build.query<
      ResourceAuditListByUidSerializersResourceAuditItemPaginatedResponseRead,
      { uid: string; page?: number; pageSize?: number }
    >({
      query: ({ uid, page = 1, pageSize = 5 }) => ({
        url: `/api/labs/resources/uid/${encodeURIComponent(uid)}/audits`,
        params: { page, page_size: pageSize },
      }),
      providesTags: (_res, _err, { uid }) => [
        { type: 'ResourceAudit', id: `UID_${uid}` },
      ],
    }),

    recordResourceAuditByUid: build.mutation<RecordAuditByUidResult, RecordAuditByUidArgs>({
      query: ({ uid, body, idempotencyKey }) => ({
        url: `/api/labs/resources/uid/${encodeURIComponent(uid)}/audits`,
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
      transformResponse: (
        res: ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead,
        meta,
      ) => ({
        audit: res.data,
        replayed: readReplayedHeader(meta),
      }),
      invalidatesTags: (_res, _err, { uid }) => [
        { type: 'ResourceAudit', id: 'LIST' },
        { type: 'ResourceAudit', id: `UID_${uid}` },
      ],
    }),

    getAllResourceAudits: build.query<
      AllResourceAuditListSerializersResourceAuditItemPaginatedResponseRead,
      AuditListQueryArgs
    >({
      query: ({
        q,
        resourceType,
        result,
        auditorId,
        sessionId,
        dateFrom,
        dateTo,
        page = 1,
        pageSize = 20,
      }) => ({
        url: '/api/labs/audits',
        params: {
          q: q || undefined,
          resource_type: resourceType || undefined,
          result: result || undefined,
          auditor_id: auditorId,
          session_id: sessionId,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          page,
          page_size: pageSize,
        },
      }),
      providesTags: [{ type: 'ResourceAudit', id: 'LIST' }],
    }),

    updateResourceAudit: build.mutation<
      ResourceAuditItemRead,
      { auditId: number; body: PatchedUpdateResourceAuditRequest }
    >({
      query: ({ auditId, body }) => ({
        url: `/api/labs/audits/${auditId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (
        res: ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead,
      ) => res.data,
      invalidatesTags: [
        { type: 'ResourceAudit', id: 'LIST' },
        { type: 'AuditSession', id: 'LIST' },
      ],
    }),

    deleteResourceAudit: build.mutation<void, number>({
      query: (auditId) => ({
        url: `/api/labs/audits/${auditId}`,
        method: 'DELETE',
      }),
      invalidatesTags: [
        { type: 'ResourceAudit', id: 'LIST' },
        { type: 'AuditSession', id: 'LIST' },
      ],
    }),

    // --- Scoped & Hierarchical Audit Sessions ---

    previewAuditScope: build.query<AuditScopePreviewRead, AuditScopePreviewQueryArgs>({
      query: (args) => ({
        url: '/api/labs/audit-sessions/preview',
        params: {
          scope_kind: args.scopeKind,
          root_building_id: args.rootBuildingId ?? undefined,
          root_room_id: args.rootRoomId ?? undefined,
          root_station_id: args.rootStationId ?? undefined,
          root_bench_id: args.rootBenchId ?? undefined,
          include_descendants: args.includeDescendants,
          include_licenses: args.includeLicenses,
          resource_types:
            args.resourceTypes && args.resourceTypes.length > 0
              ? args.resourceTypes.join(',')
              : undefined,
          department_id: args.departmentId ?? undefined,
          group_id: args.groupId ?? undefined,
          owner_id: args.ownerId ?? undefined,
          equipment_category_id: args.equipmentCategoryId ?? undefined,
          equipment_kind_id: args.equipmentKindId ?? undefined,
          bench_group_id: args.benchGroupId ?? undefined,
          license_category_id: args.licenseCategoryId ?? undefined,
          include_inactive: args.includeInactive,
          resource_uids:
            args.resourceUids && args.resourceUids.length > 0
              ? args.resourceUids.join(',')
              : undefined,
          source_session_id: args.sourceSessionId ?? undefined,
        },
      }),
      transformResponse: (
        res: AuditScopePreviewDetailSerializersAuditScopePreviewDetailResponseRead,
      ) => res.data,
    }),

    listAuditSessions: build.query<
      AuditSessionListSerializersAuditSessionPaginatedResponseRead,
      AuditSessionListQueryArgs | void
    >({
      query: (args) => ({
        url: '/api/labs/audit-sessions',
        params: {
          status: args?.status || undefined,
          scope_kind: args?.scopeKind || undefined,
          started_by_id: args?.startedById,
          q: args?.q || undefined,
          page: args?.page ?? 1,
          page_size: args?.pageSize ?? 50,
        },
      }),
      providesTags: (res) => [
        { type: 'AuditSession', id: 'LIST' },
        ...(res?.data ?? []).map((s) => ({ type: 'AuditSession' as const, id: s.id })),
      ],
    }),

    createAuditSession: build.mutation<CreateAuditSessionResult, CreateAuditSessionArgs>({
      query: ({ body, idempotencyKey }) => ({
        url: '/api/labs/audit-sessions',
        method: 'POST',
        body,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      transformResponse: (
        res: AuditSessionCreateSerializersAuditSessionDetailResponseRead,
        meta,
      ) => ({
        session: res.data,
        replayed: readReplayedHeader(meta),
      }),
      invalidatesTags: [{ type: 'AuditSession', id: 'LIST' }],
    }),

    getAuditSession: build.query<AuditSessionRead, number>({
      query: (sessionId) => ({
        url: `/api/labs/audit-sessions/${sessionId}`,
      }),
      transformResponse: (
        res: AuditSessionDetailSerializersAuditSessionDetailResponseRead,
      ) => res.data,
      providesTags: (_res, _err, sessionId) => [
        { type: 'AuditSession', id: sessionId },
      ],
    }),

    updateAuditSession: build.mutation<
      AuditSessionRead,
      { sessionId: number; body: PatchedUpdateAuditSessionRequest }
    >({
      query: ({ sessionId, body }) => ({
        url: `/api/labs/audit-sessions/${sessionId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (
        res: AuditSessionDetailSerializersAuditSessionDetailResponseRead,
      ) => res.data,
      invalidatesTags: (_res, _err, { sessionId }) => [
        { type: 'AuditSession', id: 'LIST' },
        { type: 'AuditSession', id: sessionId },
      ],
    }),

    getAuditSessionSummary: build.query<AuditSessionSummaryRead, number>({
      query: (sessionId) => ({
        url: `/api/labs/audit-sessions/${sessionId}/summary`,
      }),
      transformResponse: (
        res: AuditSessionSummaryDetailSerializersAuditSessionSummaryDetailResponseRead,
      ) => res.data,
      providesTags: (_res, _err, sessionId) => [
        { type: 'AuditSession', id: `SUMMARY_${sessionId}` },
      ],
    }),

    listAuditSessionItems: build.query<
      AuditSessionItemListSerializersAuditSessionItemPaginatedResponseRead,
      AuditSessionItemsQueryArgs
    >({
      // The checklist needs every item of a session (up to 5,000), but the API caps page_size at
      // API_PAGE_SIZE_MAX, so walk the pages and return them as one list.
      async queryFn(
        { sessionId, membership, status, resourceType, parentUid, q },
        _api,
        _extra,
        baseQuery,
      ) {
        const data: AuditSessionItemListSerializersAuditSessionItemPaginatedResponseRead['data'] = [];
        let response: AuditSessionItemListSerializersAuditSessionItemPaginatedResponseRead | undefined;
        for (let page = 1; page <= MAX_SESSION_ITEM_PAGES; page += 1) {
          const result = await baseQuery({
            url: `/api/labs/audit-sessions/${sessionId}/items`,
            params: {
              membership: membership || undefined,
              status: status || undefined,
              resource_type: resourceType || undefined,
              parent_uid: parentUid || undefined,
              q: q || undefined,
              page,
              page_size: API_PAGE_SIZE_MAX,
            },
          });
          if (result.error) return { error: result.error };
          response = result.data as AuditSessionItemListSerializersAuditSessionItemPaginatedResponseRead;
          data.push(...(response.data ?? []));
          if (!response.meta?.pagination?.next || !response.data?.length) break;
        }
        if (!response) {
          return { error: { status: 'CUSTOM_ERROR', error: 'Empty audit session item response' } };
        }
        return { data: { ...response, data } };
      },
      providesTags: (_res, _err, { sessionId }) => [
        { type: 'AuditSession', id: `ITEMS_${sessionId}` },
      ],
    }),

    recordAuditSessionScan: build.mutation<RecordSessionScanResult, RecordSessionScanArgs>({
      query: ({ sessionId, body, idempotencyKey }) => ({
        url: `/api/labs/audit-sessions/${sessionId}/scans`,
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
      transformResponse: (
        res: AuditSessionScanCreateSerializersAuditSessionScanResponseDetailResponseRead,
        meta,
      ) => ({
        ...res.data,
        replayed: readReplayedHeader(meta),
      }),
      invalidatesTags: (_res, _err, { sessionId, body }) => [
        { type: 'AuditSession', id: 'LIST' },
        { type: 'AuditSession', id: sessionId },
        { type: 'AuditSession', id: `SUMMARY_${sessionId}` },
        { type: 'AuditSession', id: `ITEMS_${sessionId}` },
        { type: 'ResourceAudit', id: 'LIST' },
        { type: 'ResourceAudit', id: `UID_${body.resource_uid}` },
      ],
    }),

    completeAuditSession: build.mutation<
      AuditSessionRead,
      { sessionId: number; body?: AuditSessionActionRequest }
    >({
      query: ({ sessionId, body }) => ({
        url: `/api/labs/audit-sessions/${sessionId}/actions/complete`,
        method: 'POST',
        body: body ?? {},
      }),
      transformResponse: (
        res: AuditSessionCompleteActionSerializersAuditSessionDetailResponseRead,
      ) => res.data,
      invalidatesTags: (_res, _err, { sessionId }) => [
        { type: 'AuditSession', id: 'LIST' },
        { type: 'AuditSession', id: sessionId },
        { type: 'AuditSession', id: `SUMMARY_${sessionId}` },
        { type: 'AuditSession', id: `ITEMS_${sessionId}` },
        { type: 'ResourceAudit', id: 'LIST' },
      ],
    }),

    cancelAuditSession: build.mutation<
      AuditSessionRead,
      { sessionId: number; body?: AuditSessionActionRequest }
    >({
      query: ({ sessionId, body }) => ({
        url: `/api/labs/audit-sessions/${sessionId}/actions/cancel`,
        method: 'POST',
        body: body ?? {},
      }),
      transformResponse: (
        res: AuditSessionCancelActionSerializersAuditSessionDetailResponseRead,
      ) => res.data,
      invalidatesTags: (_res, _err, { sessionId }) => [
        { type: 'AuditSession', id: 'LIST' },
        { type: 'AuditSession', id: sessionId },
        { type: 'AuditSession', id: `SUMMARY_${sessionId}` },
        { type: 'AuditSession', id: `ITEMS_${sessionId}` },
      ],
    }),

    getAuditUserAvatar: build.query<string | null, string>({
      query: (username) => ({ url: '/api/users', params: { username } }),
      transformResponse: (
        response: { data?: Array<{ username?: string; avatar_url?: string | null }> },
        _meta,
        username,
      ) => {
        const list = Array.isArray(response?.data) ? response.data : [];
        const user = list.find((item) => item?.username === username);
        return user?.avatar_url ?? null;
      },
      keepUnusedDataFor: 300,
    }),
  }),
});

export const {
  useLazyGetAuditCatalogPageQuery,
  useLookupAuditResourcesQuery,
  useLazyLookupAuditResourcesQuery,
  useGetResourceAuditsByUidQuery,
  useRecordResourceAuditByUidMutation,
  useGetAllResourceAuditsQuery,
  useUpdateResourceAuditMutation,
  useDeleteResourceAuditMutation,
  usePreviewAuditScopeQuery,
  useLazyPreviewAuditScopeQuery,
  useListAuditSessionsQuery,
  useCreateAuditSessionMutation,
  useGetAuditSessionQuery,
  useUpdateAuditSessionMutation,
  useGetAuditSessionSummaryQuery,
  useListAuditSessionItemsQuery,
  useLazyListAuditSessionItemsQuery,
  useRecordAuditSessionScanMutation,
  useCompleteAuditSessionMutation,
  useCancelAuditSessionMutation,
  useGetAuditUserAvatarQuery,
} = resourceAuditApi;
