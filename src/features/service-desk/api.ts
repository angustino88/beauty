import { baseApi } from '@/shared/lib/api';
import { store } from '@/app/store';
import { generatedApi } from '@/shared/api/generated/api';
import {
  useServiceDeskCategoriesOptionsRetrieveQuery,
  useServiceDeskPrioritiesOptionsRetrieveQuery,
  useServiceDeskTicketsCreateMutation,
  useServiceDeskTicketsRetrieveQuery,
  type PaginationMeta,
  type ResourceTypeEnum,
  type ServiceDeskTicketsCreateApiArg,
  type ServiceDeskTicketsCreateApiResponse,
  type ServiceDeskTicketsRetrieveApiArg,
  type TicketActivityRead,
  type TicketAttachmentRead,
  type TicketCommentRead,
} from '@/shared/api/generated/api';
import type {
  ServiceDeskTicketListResponse,
  ServiceDeskTicketQueryParams,
} from './types';
import { mapServiceDeskTicket, mapServiceDeskTicketsResponse } from './mapper';
import { uploadRetryKey } from './retryKeys';

export function useGetServiceDeskTicketsQuery(params: ServiceDeskTicketQueryParams) {
  const { data, ...queryState } = useServiceDeskTicketsRetrieveQuery({
    ...toGeneratedTicketQuery(params),
  });
  return {
    ...queryState,
    data: data ? mapServiceDeskTicketsResponse(data) : undefined,
  };
}

export function useCreateServiceDeskTicketMutation() {
  const [createTicket, mutationState] = useServiceDeskTicketsCreateMutation();
  return [
    (body: ServiceDeskTicketsCreateApiArg['ticketCreateRequest'], options: { idempotencyKey?: string } = {}) => ({
      unwrap: async () => {
        const response: ServiceDeskTicketsCreateApiResponse = await createTicket({
          ticketCreateRequest: body,
          'Idempotency-Key': options.idempotencyKey,
        }).unwrap();
        return mapServiceDeskTicket(response.data);
      },
    }),
    mutationState,
  ] as const;
}

export const useGetServiceDeskCategoriesQuery = useServiceDeskCategoriesOptionsRetrieveQuery;
export const useGetServiceDeskPrioritiesQuery = useServiceDeskPrioritiesOptionsRetrieveQuery;

export interface ServiceDeskAttachmentUpload {
  key: string;
  file: File;
  /** Attach to a reply rather than the ticket itself. */
  commentId?: number;
  /** Staff only: hide the file from the requester. */
  isRestricted?: boolean;
}

export interface ServiceDeskResourceUnlink {
  key: string;
  resourceType: ResourceTypeEnum;
  resourceId: string;
  reason?: string;
}

interface TicketActivityPage {
  data: TicketActivityRead[];
  meta?: { pagination: PaginationMeta };
}

interface TicketCommentPage {
  data: TicketCommentRead[];
  meta?: { pagination?: PaginationMeta };
}

/** The conversation is read whole: pages of 100, stopping after this many as a safety limit. */
const MAX_COMMENT_PAGES = 50;

const serviceDeskApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getServiceDeskTicketActivity: build.query<TicketActivityPage, { key: string; page: number }>({
      query: ({ key, page }) => ({
        url: `/api/service-desk/tickets/${encodeURIComponent(key)}/activity`,
        params: page > 1 ? { page } : undefined,
      }),
    }),
    getServiceDeskTicketComments: build.query<{ data: TicketCommentRead[] }, { key: string }>({
      async queryFn({ key }, _api, _extraOptions, fetchWithBQ) {
        const data: TicketCommentRead[] = [];
        for (let page = 1; page <= MAX_COMMENT_PAGES; page += 1) {
          const result = await fetchWithBQ({
            url: `/api/service-desk/tickets/${encodeURIComponent(key)}/comments`,
            params: { page, page_size: 100 },
          });
          if (result.error) return { error: result.error };
          const body = result.data as TicketCommentPage;
          data.push(...body.data);
          if (!body.meta?.pagination?.next) break;
        }
        return { data: { data } };
      },
    }),
    uploadServiceDeskAttachment: build.mutation<TicketAttachmentRead, ServiceDeskAttachmentUpload>({
      query: ({ key, file, commentId, isRestricted }) => {
        const body = new FormData();
        body.append('file', file, file.name);
        if (commentId !== undefined) body.append('comment_id', String(commentId));
        if (isRestricted) body.append('is_restricted', 'true');
        // A retry of the same file to the same place replays the first upload instead of adding it twice.
        const place = `${key}|${commentId ?? ''}|${isRestricted ? 'restricted' : ''}`;
        return {
          url: `/api/service-desk/tickets/${encodeURIComponent(key)}/attachments`,
          method: 'POST',
          body,
          headers: { 'Idempotency-Key': uploadRetryKey(file, place) },
        };
      },
      transformResponse: (response: { data: TicketAttachmentRead }) => response.data,
    }),
    downloadServiceDeskAttachment: build.mutation<null, { attachmentId: number; filename: string }>({
      query: ({ attachmentId, filename }) => ({
        url: `/api/service-desk/attachments/${attachmentId}/download`,
        method: 'GET',
        responseHandler: async (response: Response) => {
          if (!response.ok) return response.json().catch(() => null);
          saveBlob(await response.blob(), filename);
          return null;
        },
      }),
    }),
    removeServiceDeskWatcher: build.mutation<unknown, { key: string; userId: number }>({
      query: ({ key, userId }) => ({
        url: `/api/service-desk/tickets/${encodeURIComponent(key)}/watchers/${userId}`,
        method: 'DELETE',
      }),
    }),
    // The generated mutation drops the DELETE body; the API also reads these as query parameters.
    unlinkServiceDeskTicketResource: build.mutation<unknown, ServiceDeskResourceUnlink>({
      query: ({ key, resourceType, resourceId, reason }) => ({
        url: `/api/service-desk/tickets/${encodeURIComponent(key)}/resources`,
        method: 'DELETE',
        params: { resource_type: resourceType, resource_id: resourceId, ...(reason ? { reason } : {}) },
      }),
    }),
  }),
});

export const {
  useGetServiceDeskTicketActivityQuery,
  useGetServiceDeskTicketCommentsQuery,
  useUploadServiceDeskAttachmentMutation,
  useDownloadServiceDeskAttachmentMutation,
  useRemoveServiceDeskWatcherMutation,
  useUnlinkServiceDeskTicketResourceMutation,
} = serviceDeskApi;

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 100);
}

export const serviceDeskTicketApi = baseApi;

function toGeneratedTicketQuery(params: ServiceDeskTicketQueryParams): ServiceDeskTicketsRetrieveApiArg {
  return {
    q: params.search || params.q,
    page: params.page,
    pageSize: params.page_size,
    assigneeId: params.assignee_id,
    categoryId: params.category_id,
    createdAtGte: params.created_at_gte,
    createdAtLt: params.created_at_lt,
    externalReference: params.external_reference,
    impact: params.impact,
    key: params.key,
    label: params.label,
    noTeam: params.no_team,
    ordering: params.ordering,
    parentKey: params.parent_key,
    priorityId: params.priority_id,
    requesterId: params.requester_id,
    resolutionCode: params.resolution_code,
    resolutionDueAtGte: params.resolution_due_at_gte,
    resolutionDueAtLt: params.resolution_due_at_lt,
    resourceId: params.resource_id,
    resourceType: params.resource_type,
    source: params.source,
    status: params.status,
    statusId: params.status_id,
    systemState: params.system_state,
    teamId: params.team_id,
    ticketType: params.ticket_type,
    unassigned: params.unassigned,
    overdue: params.overdue,
    updatedAtGte: params.updated_at_gte,
    updatedAtLt: params.updated_at_lt,
    urgency: params.urgency,
    watcherId: params.watcher_id,
  };
}

export async function fetchServiceDeskTicketsForExport(
  params: ServiceDeskTicketQueryParams,
): Promise<ServiceDeskTicketListResponse> {
  const request = store.dispatch(generatedApi.endpoints.serviceDeskTicketsRetrieve.initiate(
    toGeneratedTicketQuery(params),
    { subscribe: false },
  ));
  try {
    return mapServiceDeskTicketsResponse(await request.unwrap());
  } finally {
    request.unsubscribe();
  }
}
