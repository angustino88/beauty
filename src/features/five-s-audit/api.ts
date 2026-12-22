/** 5S audit API calls (`/api/labs/five-s/...`). Types come from the generated OpenAPI client. */
import { baseApi } from '@/shared/lib/api';
import type {
  BeginFiveSAuditRequest,
  CreateFiveSTemplateRequest,
  FiveSReferencePhotoRead,
  FiveSTemplateDetailRead,
  PatchedUpdateFiveSTemplateRequest,
  PatchedUpdateFiveSTemplateVersionRequest,
  CancelFiveSAuditRequest,
  CreateFiveSScheduleRequest,
  FiveSScheduleRead,
  FiveSTrendPointRead,
  PatchedUpdateFiveSScheduleRequest,
  CompleteFiveSFixRequest,
  FiveSFixDetailRead,
  FiveSFixKindEnum,
  FiveSFixRead,
  PatchedUpdateFiveSFixRequest,
  RaiseFiveSFixRequest,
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
  isOverdue?: boolean;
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
  /** After photos: the fix they show done. */
  fixId?: number | null;
}

export interface FixListArgs {
  status?: string;
  isOverdue?: boolean;
  isMine?: boolean;
  auditId?: number;
  kind?: FiveSFixKindEnum;
  q?: string;
  page?: number;
  pageSize?: number;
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

/** The saved row, or null when the request failed (the caller of the mutation reports that). */
async function savedData<T>(queryFulfilled: Promise<{ data: T }>): Promise<T | null> {
  try {
    return (await queryFulfilled).data;
  } catch {
    return null;
  }
}

/** A changed fix refreshes itself, the fix list and its audit (report, fix counts). */
function fixChanged(result: FiveSFixDetailRead | undefined, _error: unknown, { id }: { id: number }) {
  return [
    { type: 'FiveSFix' as const, id },
    { type: 'FiveSFix' as const, id: 'LIST' },
    ...(result ? auditTag(result.audit_id) : []),
  ];
}

/** A changed version refreshes itself and its checklist (version list, published version). */
function versionChanged(result: FiveSTemplateVersionRead | undefined, _error: unknown, { id }: { id: number }) {
  return [
    { type: 'FiveSTemplate' as const, id: `V${id}` },
    { type: 'FiveSTemplate' as const, id: 'LIST' },
    ...(result ? [{ type: 'FiveSTemplate' as const, id: result.template.id }] : []),
  ];
}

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
    /** Checklists an audit can start from; managers pass ``includeInactive`` for drafts and switched-off ones. */
    listFiveSTemplates: build.query<FiveSTemplateRead[], { includeInactive?: boolean } | void>({
      query: (args) => ({
        url: `${BASE}/templates`,
        params: { page_size: PAGE_SIZE_MAX, include_inactive: args?.includeInactive ? 'true' : undefined },
      }),
      transformResponse: (response: Paged<FiveSTemplateRead>) => response.data ?? [],
      providesTags: [{ type: 'FiveSTemplate', id: 'LIST' }],
    }),
    getFiveSTemplate: build.query<FiveSTemplateDetailRead, number>({
      query: (id) => `${BASE}/templates/${id}`,
      transformResponse: unwrap<FiveSTemplateDetailRead>,
      providesTags: (_result, _error, id) => [{ type: 'FiveSTemplate', id }],
    }),
    createFiveSTemplate: build.mutation<FiveSTemplateDetailRead, CreateFiveSTemplateRequest>({
      query: (body) => ({ url: `${BASE}/templates`, method: 'POST', body }),
      transformResponse: unwrap<FiveSTemplateDetailRead>,
      invalidatesTags: [{ type: 'FiveSTemplate', id: 'LIST' }],
    }),
    updateFiveSTemplate: build.mutation<FiveSTemplateDetailRead, { id: number; body: PatchedUpdateFiveSTemplateRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/templates/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap<FiveSTemplateDetailRead>,
      invalidatesTags: (_result, _error, { id }) => [{ type: 'FiveSTemplate', id }, { type: 'FiveSTemplate', id: 'LIST' }],
    }),
    createFiveSTemplateDraft: build.mutation<FiveSTemplateVersionRead, number>({
      query: (templateId) => ({ url: `${BASE}/templates/${templateId}/versions`, method: 'POST', body: {} }),
      transformResponse: unwrap<FiveSTemplateVersionRead>,
      invalidatesTags: (_result, _error, templateId) => [{ type: 'FiveSTemplate', id: templateId }, { type: 'FiveSTemplate', id: 'LIST' }],
    }),
    getFiveSTemplateVersionById: build.query<FiveSTemplateVersionRead, number>({
      query: (id) => `${BASE}/template-versions/${id}`,
      transformResponse: unwrap<FiveSTemplateVersionRead>,
      providesTags: (_result, _error, id) => [{ type: 'FiveSTemplate', id: `V${id}` }],
    }),
    updateFiveSTemplateVersion: build.mutation<FiveSTemplateVersionRead, { id: number; body: PatchedUpdateFiveSTemplateVersionRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/template-versions/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap<FiveSTemplateVersionRead>,
      invalidatesTags: versionChanged,
    }),
    publishFiveSTemplateVersion: build.mutation<FiveSTemplateVersionRead, { id: number }>({
      query: ({ id }) => ({ url: `${BASE}/template-versions/${id}/actions/publish`, method: 'POST', body: {} }),
      transformResponse: unwrap<FiveSTemplateVersionRead>,
      invalidatesTags: versionChanged,
    }),
    retireFiveSTemplateVersion: build.mutation<FiveSTemplateVersionRead, { id: number }>({
      query: ({ id }) => ({ url: `${BASE}/template-versions/${id}/actions/retire`, method: 'POST', body: {} }),
      transformResponse: unwrap<FiveSTemplateVersionRead>,
      invalidatesTags: versionChanged,
    }),
    getFiveSReferencePhoto: build.query<FiveSReferencePhotoRead | null, { targetType: FiveSTargetTypeEnum; targetId: number }>({
      query: ({ targetType, targetId }) => `${BASE}/targets/${targetType}/${targetId}/reference-photo`,
      transformResponse: (response: Envelope<{ reference_photo: FiveSReferencePhotoRead | null }>) => response.data.reference_photo,
      providesTags: (_result, _error, { targetType, targetId }) => [{ type: 'FiveSReferencePhoto', id: `${targetType}-${targetId}` }],
    }),
    setFiveSReferencePhoto: build.mutation<
      FiveSReferencePhotoRead,
      { targetType: FiveSTargetTypeEnum; targetId: number; file: File; caption?: string; auditId?: number }
    >({
      query: ({ targetType, targetId, file, caption }) => {
        const body = new FormData();
        body.append('file', file);
        if (caption) body.append('caption', caption);
        return { url: `${BASE}/targets/${targetType}/${targetId}/reference-photo`, method: 'PUT', body };
      },
      transformResponse: (response: Envelope<{ reference_photo: FiveSReferencePhotoRead }>) => response.data.reference_photo,
      invalidatesTags: (_result, _error, { targetType, targetId, auditId }) => [
        { type: 'FiveSReferencePhoto', id: `${targetType}-${targetId}` },
        ...(auditId ? [{ type: 'FiveSAudit' as const, id: auditId }] : []),
      ],
    }),
    getFiveSTemplateVersion: build.query<FiveSTemplateVersionRead, { templateId: number; version: number }>({
      query: ({ templateId, version }) => `${BASE}/templates/${templateId}/versions/${version}`,
      transformResponse: unwrap<FiveSTemplateVersionRead>,
    }),
    listFiveSOverview: build.query<PagedRows<FiveSOverviewRowRead>, OverviewArgs>({
      query: ({ targetType, band, isOverdue, q, page, pageSize }) => ({
        url: `${BASE}/overview`,
        params: {
          target_type: targetType || undefined,
          band: band || undefined,
          is_overdue: isOverdue ? 'true' : undefined,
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
      async onQueryStarted({ id }, { dispatch, getState, queryFulfilled }) {
        const data = await savedData(queryFulfilled);
        if (!data) return;
        // Answers are saved on their own and may be newer than the ones in this response.
        dispatch(fiveSApi.util.updateQueryData('getFiveSAudit', id, (audit) => ({ ...data, answers: audit.answers })));
        if (auditIsLoading(getState(), id)) dispatch(rereadAudit(id));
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
      async onQueryStarted({ auditId }, { dispatch, getState, queryFulfilled }) {
        const data = await savedData(queryFulfilled);
        if (!data) return;
        dispatch(
          fiveSApi.util.updateQueryData('getFiveSAudit', auditId, (audit) => {
            const index = audit.answers.findIndex((answer) => answer.id === data.id);
            if (index >= 0) audit.answers[index] = data;
          }),
        );
        if (auditIsLoading(getState(), auditId)) dispatch(rereadAudit(auditId));
      },
    }),
    uploadFiveSPhoto: build.mutation<FiveSPhotoRead, UploadPhotoArgs>({
      query: ({ auditId, file, kind, answerId, fixId }) => {
        const form = new FormData();
        form.append('file', file);
        form.append('original_filename', file.name);
        if (kind) form.append('kind', kind);
        if (answerId) form.append('answer_id', String(answerId));
        if (fixId) form.append('fix_id', String(fixId));
        if (file.lastModified) form.append('client_modified_at', new Date(file.lastModified).toISOString());
        return { url: `${BASE}/audits/${auditId}/photos`, method: 'POST', body: form };
      },
      transformResponse: unwrap<FiveSPhotoRead>,
      invalidatesTags: (_result, _error, { auditId, fixId }) => [
        { type: 'FiveSAudit', id: auditId },
        ...(fixId ? [{ type: 'FiveSFix' as const, id: fixId }] : []),
      ],
    }),
    updateFiveSPhoto: build.mutation<FiveSPhotoRead, { id: number; auditId: number; body: PatchedUpdateFiveSPhotoRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/photos/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap<FiveSPhotoRead>,
      async onQueryStarted({ auditId }, { dispatch, getState, queryFulfilled }) {
        const data = await savedData(queryFulfilled);
        if (!data) return;
        dispatch(
          fiveSApi.util.updateQueryData('getFiveSAudit', auditId, (audit) => {
            const index = audit.photos.findIndex((photo) => photo.id === data.id);
            if (index >= 0) audit.photos[index] = data;
          }),
        );
        if (auditIsLoading(getState(), auditId)) dispatch(rereadAudit(auditId));
      },
    }),
    deleteFiveSPhoto: build.mutation<void, { id: number; auditId: number; fixId?: number | null }>({
      query: ({ id }) => ({ url: `${BASE}/photos/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, _error, { auditId, fixId }) => [
        { type: 'FiveSAudit', id: auditId },
        ...(fixId ? [{ type: 'FiveSFix' as const, id: fixId }] : []),
      ],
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
    beginFiveSAudit: build.mutation<FiveSAuditDetailRead, { id: number; body: BeginFiveSAuditRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/audits/${id}/actions/start`, method: 'POST', body }),
      transformResponse: unwrap<FiveSAuditDetailRead>,
      invalidatesTags: (_result, _error, { id }) => auditTag(id),
    }),
    listFiveSSchedules: build.query<PagedRows<FiveSScheduleRead>, { isActive?: boolean; q?: string; page?: number; pageSize?: number }>({
      query: ({ isActive, q, page, pageSize }) => ({
        url: `${BASE}/schedules`,
        params: {
          is_active: isActive === undefined ? undefined : String(isActive),
          q: q || undefined,
          page,
          page_size: pageSize,
        },
      }),
      transformResponse: unwrapPage<FiveSScheduleRead>,
      providesTags: [{ type: 'FiveSSchedule', id: 'LIST' }],
    }),
    createFiveSSchedule: build.mutation<FiveSScheduleRead, CreateFiveSScheduleRequest>({
      query: (body) => ({ url: `${BASE}/schedules`, method: 'POST', body }),
      transformResponse: unwrap<FiveSScheduleRead>,
      invalidatesTags: [{ type: 'FiveSSchedule', id: 'LIST' }, { type: 'FiveSOverview', id: 'LIST' }],
    }),
    updateFiveSSchedule: build.mutation<FiveSScheduleRead, { id: number; body: PatchedUpdateFiveSScheduleRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/schedules/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap<FiveSScheduleRead>,
      invalidatesTags: [{ type: 'FiveSSchedule', id: 'LIST' }, { type: 'FiveSOverview', id: 'LIST' }],
    }),
    getFiveSTrend: build.query<FiveSTrendPointRead[], { targetType: FiveSTargetTypeEnum; targetId: number; limit?: number }>({
      query: ({ targetType, targetId, limit }) => ({
        url: `${BASE}/trends`,
        params: { target_type: targetType, target_id: targetId, limit: limit ?? 12 },
      }),
      transformResponse: unwrap<FiveSTrendPointRead[]>,
      providesTags: [{ type: 'FiveSOverview', id: 'LIST' }],
    }),
    listFiveSFixes: build.query<PagedRows<FiveSFixRead>, FixListArgs>({
      query: ({ status, isOverdue, isMine, auditId, kind, q, page, pageSize }) => ({
        url: `${BASE}/fixes`,
        params: {
          status: status || undefined,
          is_overdue: isOverdue === undefined ? undefined : String(isOverdue),
          is_mine: isMine ? 'true' : undefined,
          audit_id: auditId,
          kind,
          q: q || undefined,
          page,
          page_size: pageSize,
        },
      }),
      transformResponse: unwrapPage<FiveSFixRead>,
      providesTags: (result) => [
        { type: 'FiveSFix' as const, id: 'LIST' },
        ...(result?.rows ?? []).map((row) => ({ type: 'FiveSFix' as const, id: row.id })),
      ],
    }),
    getFiveSFix: build.query<FiveSFixDetailRead, number>({
      query: (id) => `${BASE}/fixes/${id}`,
      transformResponse: unwrap<FiveSFixDetailRead>,
      providesTags: (_result, _error, id) => [{ type: 'FiveSFix', id }],
    }),
    raiseFiveSFix: build.mutation<FiveSFixDetailRead, { auditId: number; body: RaiseFiveSFixRequest }>({
      query: ({ auditId, body }) => ({ url: `${BASE}/audits/${auditId}/fixes`, method: 'POST', body }),
      transformResponse: unwrap<FiveSFixDetailRead>,
      invalidatesTags: (_result, _error, { auditId }) => [...auditTag(auditId), { type: 'FiveSFix', id: 'LIST' }],
    }),
    updateFiveSFix: build.mutation<FiveSFixDetailRead, { id: number; body: PatchedUpdateFiveSFixRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/fixes/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap<FiveSFixDetailRead>,
      invalidatesTags: fixChanged,
    }),
    completeFiveSFix: build.mutation<FiveSFixDetailRead, { id: number; body: CompleteFiveSFixRequest }>({
      query: ({ id, body }) => ({ url: `${BASE}/fixes/${id}/actions/complete`, method: 'POST', body }),
      transformResponse: unwrap<FiveSFixDetailRead>,
      invalidatesTags: fixChanged,
    }),
    verifyFiveSFix: build.mutation<FiveSFixDetailRead, { id: number }>({
      query: ({ id }) => ({ url: `${BASE}/fixes/${id}/actions/verify`, method: 'POST', body: {} }),
      transformResponse: unwrap<FiveSFixDetailRead>,
      invalidatesTags: fixChanged,
    }),
    reopenFiveSFix: build.mutation<FiveSFixDetailRead, { id: number; comment: string }>({
      query: ({ id, comment }) => ({ url: `${BASE}/fixes/${id}/actions/reopen`, method: 'POST', body: { comment } }),
      transformResponse: unwrap<FiveSFixDetailRead>,
      invalidatesTags: fixChanged,
    }),
    raiseFiveSFixTicket: build.mutation<FiveSFixDetailRead, { id: number }>({
      query: ({ id }) => ({ url: `${BASE}/fixes/${id}/actions/raise-ticket`, method: 'POST', body: {} }),
      transformResponse: unwrap<FiveSFixDetailRead>,
      invalidatesTags: fixChanged,
    }),
    cancelFiveSFix: build.mutation<FiveSFixDetailRead, { id: number; comment: string }>({
      query: ({ id, comment }) => ({ url: `${BASE}/fixes/${id}/actions/cancel`, method: 'POST', body: { comment } }),
      transformResponse: unwrap<FiveSFixDetailRead>,
      invalidatesTags: fixChanged,
    }),
  }),
  overrideExisting: false,
});

type ApiState = Parameters<ReturnType<typeof fiveSApi.endpoints.getFiveSAudit.select>>[0];

/** A refetch on its way (a photo was added) may have read the audit before the save that just finished. */
function auditIsLoading(state: unknown, id: number): boolean {
  return fiveSApi.endpoints.getFiveSAudit.select(id)(state as ApiState).isLoading;
}

function rereadAudit(id: number) {
  return fiveSApi.util.invalidateTags([{ type: 'FiveSAudit', id }]);
}

export const {
  useCreateFiveSTemplateDraftMutation,
  useCreateFiveSTemplateMutation,
  useGetFiveSReferencePhotoQuery,
  useGetFiveSTemplateQuery,
  useGetFiveSTemplateVersionByIdQuery,
  usePublishFiveSTemplateVersionMutation,
  useRaiseFiveSFixTicketMutation,
  useRetireFiveSTemplateVersionMutation,
  useSetFiveSReferencePhotoMutation,
  useUpdateFiveSTemplateMutation,
  useUpdateFiveSTemplateVersionMutation,
  useBeginFiveSAuditMutation,
  useCreateFiveSScheduleMutation,
  useGetFiveSTrendQuery,
  useListFiveSSchedulesQuery,
  useUpdateFiveSScheduleMutation,
  useCancelFiveSAuditMutation,
  useCancelFiveSFixMutation,
  useCompleteFiveSFixMutation,
  useGetFiveSFixQuery,
  useListFiveSFixesQuery,
  useRaiseFiveSFixMutation,
  useReopenFiveSFixMutation,
  useUpdateFiveSFixMutation,
  useVerifyFiveSFixMutation,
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
