import { baseApi } from '@/shared/lib/api';
import { store } from '@/app/store';
import { generatedApi } from '@/shared/api/generated/api';
import {
  useServiceDeskCategoriesOptionsRetrieveQuery,
  useServiceDeskPrioritiesOptionsRetrieveQuery,
  useServiceDeskTicketsCreateMutation,
  useServiceDeskTicketsRetrieveQuery,
  type PaginationMeta,
  type ServiceDeskTicketsCreateApiArg,
  type ServiceDeskTicketsCreateApiResponse,
  type ServiceDeskTicketsRetrieveApiArg,
  type TicketActivityRead,
  type TicketAttachmentRead,
  type UsersRetrieveApiResponse,
} from '@/shared/api/generated/api';
import { normalizeAvatarUrl } from '@/shared/utils/avatar';
import type {
  ServiceDeskTicketListResponse,
  ServiceDeskTicketQueryParams,
} from './types';
import { mapServiceDeskTicket, mapServiceDeskTicketsResponse } from './mapper';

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
    (body: ServiceDeskTicketsCreateApiArg['ticketCreateRequest']) => ({
      unwrap: async () => {
        const response: ServiceDeskTicketsCreateApiResponse = await createTicket({ ticketCreateRequest: body }).unwrap();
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

interface TicketActivityPage {
  data: TicketActivityRead[];
  meta?: { pagination: PaginationMeta };
}

const serviceDeskApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getServiceDeskTicketActivity: build.query<TicketActivityPage, { key: string; page: number }>({
      query: ({ key, page }) => ({
        url: `/api/service-desk/tickets/${encodeURIComponent(key)}/activity`,
        params: page > 1 ? { page } : undefined,
      }),
    }),
    uploadServiceDeskAttachment: build.mutation<TicketAttachmentRead, ServiceDeskAttachmentUpload>({
      query: ({ key, file, commentId, isRestricted }) => {
        const body = new FormData();
        body.append('file', file, file.name);
        if (commentId !== undefined) body.append('comment_id', String(commentId));
        if (isRestricted) body.append('is_restricted', 'true');
        return { url: `/api/service-desk/tickets/${encodeURIComponent(key)}/attachments`, method: 'POST', body };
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
    removeServiceDeskWatcher: build.mutation<unknown, { key: string; userId?: number }>({
      query: ({ key, userId }) => ({
        url: `/api/service-desk/tickets/${encodeURIComponent(key)}/watchers`,
        method: 'DELETE',
        params: userId !== undefined ? { user_id: userId } : undefined,
      }),
    }),
    getServiceDeskUserAvatar: build.query<string | null, string>({
      query: (username) => ({ url: '/api/users', params: { username } }),
      transformResponse: (response: UsersRetrieveApiResponse, _meta, username) => {
        const list = Array.isArray(response?.data) ? response.data : [];
        const user = list.find((item) => item?.username === username);
        return normalizeAvatarUrl(user?.avatar_url ?? null);
      },
      keepUnusedDataFor: 300,
    }),
  }),
});

export const {
  useGetServiceDeskTicketActivityQuery,
  useUploadServiceDeskAttachmentMutation,
  useDownloadServiceDeskAttachmentMutation,
  useRemoveServiceDeskWatcherMutation,
  useGetServiceDeskUserAvatarQuery,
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
    createdAfter: params.created_after,
    createdBefore: params.created_before,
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
    resolutionDueAfter: params.resolution_due_after,
    resolutionDueBefore: params.resolution_due_before,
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
    updatedAfter: params.updated_after,
    updatedBefore: params.updated_before,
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
