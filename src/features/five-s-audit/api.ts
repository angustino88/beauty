/** 5S audit API calls (`/api/labs/five-s/...`). Types come from the generated OpenAPI client. */
import { baseApi } from '@/shared/lib/api';
import type {
  CancelFiveSAuditRequest,
  FiveSAnswerRead,
  FiveSAuditDetailRead,
  FiveSAuditRead,
  FiveSEntryModeEnum,
  FiveSOverviewRowRead,
  FiveSPhotoRead,
  FiveSPhotoUploadKindEnum,
  FiveSReportRead,
  FiveSSheetRead,
  FiveSTargetTypeEnum,
  FiveSTemplateRead,
  FiveSTemplateVersionRead,
  PatchedUpdateFiveSAuditRequest,
  PatchedUpdateFiveSPhotoRequest,
  ReviewFiveSAuditRequest,
  SaveFiveSAnswerRequest,
  SubmitFiveSAuditRequest,
} from '@/shared/api/generated/api';

const BASE = '/api/labs/five-s';
const PAGE_SIZE_MAX = 100;

interface Envelope<T> {
  data: T;
}

interface Paged<T> {
  data: T[];
  meta?: { pagination?: { count?: number | null; next?: string | null } };
}

export interface PagedRows<T> {
  rows: T[];
  count: number;
}

const unwrap = <T,>(response: Envelope<T>) => response.data;
const unwrapPage = <T,>(response: Paged<T>): PagedRows<T> => ({
  rows: response.data ?? [],
  count: response.meta?.pagination?.count ?? response.data?.length ?? 0,
});

export interface OverviewArgs {
  targetType?: FiveSTargetTypeEnum;
  band?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditListArgs {
  targetType?: FiveSTargetTypeEnum;
  roomId?: number;
  stationId?: number;
  benchId?: number;
  status?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface StartAuditArgs {
  templateId: number;
  entryMode: FiveSEntryModeEnum;
  targetType?: FiveSTargetTypeEnum;
  targetId?: number;
  targetUid?: string;
}

export interface UploadPhotoArgs {
  auditId: number;
  file: File;
  kind?: FiveSPhotoUploadKindEnum;
  answerId?: number | null;
}

export interface TargetOption {
  id: number;
  name: string;
  sku: string | null;
}

const TARGET_LIST_URL: Record<FiveSTargetTypeEnum, string> = {
  room: '/api/labs/rooms',
  station: '/api/labs/stations',
  bench: '/api/labs/benches',
};

const auditTag = (id: number) => [{ type: 'FiveSAudit' as const, id }, { type: 'FiveSOverview' as const, id: 'LIST' }];

export const fiveSApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listFiveSTargetOptions: build.query<TargetOption[], { targetType: FiveSTargetTypeEnum; q?: string }>({
      query: ({ targetType, q }) => ({
        url: TARGET_LIST_URL[targetType],
        params: { q: q?.trim() || undefined, ordering: 'name', page_size: 50 },
      }),
      transformResponse: (response: Paged<{ id: number; name?: string | null; sku?: string | null }>) =>
        (response.data ?? []).map((row) => ({ id: row.id, name: row.name || row.sku || `#${row.id}`, sku: row.sku ?? null })),
    }),
    listFiveSTemplates: build.query<FiveSTemplateRead[], void>({
      query: () => ({ url: `${BASE}/templates`, params: { page_size: PAGE_SIZE_MAX } }),
      transformResponse: (response: Paged<FiveSTemplateRead>) => response.data ?? [],
    }),
    getFiveSTemplateVersion: build.query<FiveSTemplateVersionRead, { templateId: number; version: number }>({
      query: ({ templateId, version }) => `${BASE}/templates/${templateId}/versions/${version}`,
      transformResponse: unwrap<FiveSTemplateVersionRead>,
    }),
    listFiveSOverview: build.query<PagedRows<FiveSOverviewRowRead>, OverviewArgs>({
      query: ({ targetType, band, q, page, pageSize }) => ({
        url: `${BASE}/overview`,
        params: {
          target_type: targetType || undefined,
          band: band || undefined,
          q: q?.trim() || undefined,
          page: page || undefined,
          page_size: Math.min(pageSize ?? 50, PAGE_SIZE_MAX),
        },
      }),
      transformResponse: unwrapPage<FiveSOverviewRowRead>,
      providesTags: [{ type: 'FiveSOverview', id: 'LIST' }],
    }),
    listFiveSAudits: build.query<PagedRows<FiveSAuditRead>, AuditListArgs>({
      query: ({ targetType, roomId, stationId, benchId, status, q, page, pageSize }) => ({
        url: `${BASE}/audits`,
        params: {
          target_type: targetType || undefined,
          room_id: roomId,
          station_id: stationId,
          bench_id: benchId,
          status: status || undefined,
          q: q?.trim() || undefined,
          page: page || undefined,
          page_size: Math.min(pageSize ?? 50, PAGE_SIZE_MAX),
        },
      }),
      transformResponse: unwrapPage<FiveSAuditRead>,
      providesTags: [{ type: 'FiveSOverview', id: 'LIST' }],
    }),
    getFiveSAudit: build.query<FiveSAuditDetailRead, number>({
      query: (id) => `${BASE}/audits/${id}`,
      transformResponse: unwrap<FiveSAuditDetailRead>,
      providesTags: (_result, _error, id) => [{ type: 'FiveSAudit', id }],
    }),
    getFiveSSheet: build.query<FiveSSheetRead, number>({
      query: (id) => `${BASE}/audits/${id}/sheet`,
      transformResponse: unwrap<FiveSSheetRead>,
      providesTags: (_result, _error, id) => [{ type: 'FiveSAudit', id }],
    }),
    getFiveSReport: build.query<FiveSReportRead, number>({
      query: (id) => `${BASE}/audits/${id}/report`,
      transformResponse: unwrap<FiveSReportRead>,
      providesTags: (_result, _error, id) => [{ type: 'FiveSAudit', id }],
    }),
    startFiveSAudit: build.mutation<FiveSAuditDetailRead, StartAuditArgs>({
      query: ({ templateId, entryMode, targetType, targetId, targetUid }) => ({
        url: `${BASE}/audits`,
        method: 'POST',
        body: targetUid
          ? { template_id: templateId, entry_mode: entryMode, target_uid: targetUid }
          : { template_id: templateId, entry_mode: entryMode, target_type: targetType, target_id: targetId },
      }),
      transformResponse: unwrap<FiveSAuditDetailRead>,
      invalidatesTags: [{ type: 'FiveSOverview', id: 'LIST' }],
    }),
    updateFiveSAudit: build.mutation<FiveSAuditDetailRead, { id: number; body: PatchedUpdateFiveSAuditRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/audits/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap<FiveSAuditDetailRead>,
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(fiveSApi.util.updateQueryData('getFiveSAudit', id, () => data));
      },
      invalidatesTags: [{ type: 'FiveSOverview', id: 'LIST' }],
    }),
    saveFiveSAnswer: build.mutation<FiveSAnswerRead, { auditId: number; answerId: number; body: SaveFiveSAnswerRequest }>({
      query: ({ auditId, answerId, body }) => ({
        url: `${BASE}/audits/${auditId}/answers/${answerId}`,
        method: 'PUT',
        body,
      }),
      transformResponse: unwrap<FiveSAnswerRead>,
      // Patch the cached audit in place: no refetch per keystroke while entering 25 rows.
      async onQueryStarted({ auditId }, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(
          fiveSApi.util.updateQueryData('getFiveSAudit', auditId, (audit) => {
            const index = audit.answers.findIndex((answer) => answer.id === data.id);
            if (index >= 0) audit.answers[index] = data;
          }),
        );
      },
    }),
    uploadFiveSPhoto: build.mutation<FiveSPhotoRead, UploadPhotoArgs>({
      query: ({ auditId, file, kind, answerId }) => {
        const form = new FormData();
        form.append('file', file);
        form.append('original_filename', file.name);
        if (kind) form.append('kind', kind);
        if (answerId) form.append('answer_id', String(answerId));
        if (file.lastModified) form.append('client_modified_at', new Date(file.lastModified).toISOString());
        return { url: `${BASE}/audits/${auditId}/photos`, method: 'POST', body: form };
      },
      transformResponse: unwrap<FiveSPhotoRead>,
      invalidatesTags: (_result, _error, { auditId }) => [{ type: 'FiveSAudit', id: auditId }],
    }),
    updateFiveSPhoto: build.mutation<FiveSPhotoRead, { id: number; auditId: number; body: PatchedUpdateFiveSPhotoRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/photos/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap<FiveSPhotoRead>,
      async onQueryStarted({ auditId }, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(
          fiveSApi.util.updateQueryData('getFiveSAudit', auditId, (audit) => {
            const index = audit.photos.findIndex((photo) => photo.id === data.id);
            if (index >= 0) audit.photos[index] = data;
          }),
        );
      },
    }),
    deleteFiveSPhoto: build.mutation<void, { id: number; auditId: number }>({
      query: ({ id }) => ({ url: `${BASE}/photos/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, _error, { auditId }) => [{ type: 'FiveSAudit', id: auditId }],
    }),
    markFiveSSheetPrinted: build.mutation<FiveSAuditDetailRead, number>({
      query: (id) => ({ url: `${BASE}/audits/${id}/actions/mark-printed`, method: 'POST', body: {} }),
      transformResponse: unwrap<FiveSAuditDetailRead>,
      invalidatesTags: (_result, _error, id) => auditTag(id),
    }),
    submitFiveSAudit: build.mutation<FiveSAuditDetailRead, { id: number; body?: SubmitFiveSAuditRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/audits/${id}/actions/submit`, method: 'POST', body: body ?? {} }),
      transformResponse: unwrap<FiveSAuditDetailRead>,
      invalidatesTags: (_result, _error, { id }) => auditTag(id),
    }),
    reviewFiveSAudit: build.mutation<FiveSAuditDetailRead, { id: number; body: ReviewFiveSAuditRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/audits/${id}/actions/review`, method: 'POST', body }),
      transformResponse: unwrap<FiveSAuditDetailRead>,
      invalidatesTags: (_result, _error, { id }) => auditTag(id),
    }),
    cancelFiveSAudit: build.mutation<FiveSAuditDetailRead, { id: number; body: CancelFiveSAuditRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/audits/${id}/actions/cancel`, method: 'POST', body }),
      transformResponse: unwrap<FiveSAuditDetailRead>,
      invalidatesTags: (_result, _error, { id }) => auditTag(id),
    }),
  }),
  overrideExisting: false,
});

export const {
  useCancelFiveSAuditMutation,
  useDeleteFiveSPhotoMutation,
  useGetFiveSAuditQuery,
  useGetFiveSReportQuery,
  useGetFiveSSheetQuery,
  useGetFiveSTemplateVersionQuery,
  useListFiveSAuditsQuery,
  useListFiveSOverviewQuery,
  useListFiveSTargetOptionsQuery,
  useListFiveSTemplatesQuery,
  useMarkFiveSSheetPrintedMutation,
  useReviewFiveSAuditMutation,
  useSaveFiveSAnswerMutation,
  useStartFiveSAuditMutation,
  useSubmitFiveSAuditMutation,
  useUpdateFiveSAuditMutation,
  useUpdateFiveSPhotoMutation,
  useUploadFiveSPhotoMutation,
} = fiveSApi;
