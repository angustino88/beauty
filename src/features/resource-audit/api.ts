import { baseApi } from '@/shared/lib/api';
import type {
  AllResourceAuditListSerializersResourceAuditItemPaginatedResponseRead,
  AuditCatalogResponseRead,
  PatchedUpdateResourceAuditRequest,
  RecordResourceAuditRequest,
  ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead,
  ResourceAuditItemRead,
  ResourceAuditListBySkuSerializersResourceAuditItemPaginatedResponseRead,
  ResourceAuditListByUidSerializersResourceAuditItemPaginatedResponseRead,
  ResourceLookupMatchRead,
  ResourceLookupSerializersResourceLookupMatchListResponseRead,
} from '@/shared/api/generated/api';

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

export interface RecordAuditBySkuArgs {
  sku: string;
  body: RecordResourceAuditRequest;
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
            page_size: pageSize ?? 500,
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

    getResourceAuditsBySku: build.query<
      ResourceAuditListBySkuSerializersResourceAuditItemPaginatedResponseRead,
      { sku: string; page?: number; pageSize?: number }
    >({
      query: ({ sku, page = 1, pageSize = 5 }) => ({
        url: `/api/labs/resources/sku/${encodeURIComponent(sku)}/audits`,
        params: { page, page_size: pageSize },
      }),
      providesTags: (_res, _err, { sku }) => [
        { type: 'ResourceAudit', id: `SKU_${sku}` },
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
      ) => {
        const response = (meta as { response?: Response } | undefined)?.response;
        const replayed =
          response?.headers?.get('Idempotency-Replayed')?.toLowerCase() === 'true';
        return { audit: res.data, replayed };
      },
      invalidatesTags: (_res, _err, { uid }) => [
        { type: 'ResourceAudit', id: 'LIST' },
        { type: 'ResourceAudit', id: `UID_${uid}` },
      ],
    }),

    recordResourceAuditBySku: build.mutation<ResourceAuditItemRead, RecordAuditBySkuArgs>({
      query: ({ sku, body }) => ({
        url: `/api/labs/resources/sku/${encodeURIComponent(sku)}/audits`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        res: ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead,
      ) => res.data,
      invalidatesTags: (_res, _err, { sku }) => [
        { type: 'ResourceAudit', id: 'LIST' },
        { type: 'ResourceAudit', id: `SKU_${sku}` },
      ],
    }),

    getAllResourceAudits: build.query<
      AllResourceAuditListSerializersResourceAuditItemPaginatedResponseRead,
      AuditListQueryArgs
    >({
      query: ({ q, resourceType, result, auditorId, page = 1, pageSize = 20 }) => ({
        url: '/api/labs/audits',
        params: {
          q: q || undefined,
          resource_type: resourceType || undefined,
          result: result || undefined,
          auditor_id: auditorId,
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
      invalidatesTags: [{ type: 'ResourceAudit', id: 'LIST' }],
    }),

    deleteResourceAudit: build.mutation<void, number>({
      query: (auditId) => ({
        url: `/api/labs/audits/${auditId}`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'ResourceAudit', id: 'LIST' }],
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
  useGetResourceAuditsBySkuQuery,
  useRecordResourceAuditByUidMutation,
  useRecordResourceAuditBySkuMutation,
  useGetAllResourceAuditsQuery,
  useUpdateResourceAuditMutation,
  useDeleteResourceAuditMutation,
  useGetAuditUserAvatarQuery,
} = resourceAuditApi;
