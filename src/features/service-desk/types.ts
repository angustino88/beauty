import type { ServiceDeskTicketsRetrieveApiArg } from '@/shared/api/generated/api';

export interface ServiceDeskUserRef {
  id?: number;
  username?: string;
  name?: string;
  displayName?: string;
  display_name?: string;
  email?: string;
}

export interface ServiceDeskChoiceRef {
  value: string;
  label: string;
}

export interface ServiceDeskTicket {
  id: number | string;
  key: string;
  number?: number;
  subject: string;
  ticket_type?: ServiceDeskChoiceRef | string | null;
  source?: ServiceDeskChoiceRef | string | null;
  impact?: string | null;
  urgency?: string | null;
  category?: { id: number; name: string } | null;
  priority?: { id: number; name: string; level?: number; rank?: number } | string | null;
  status?: { id: number; name: string; system_state?: string } | string | null;
  requester?: ServiceDeskUserRef | string | null;
  assignee?: ServiceDeskUserRef | string | null;
  team?: { id: number; name: string } | null;
  created_at?: string | null;
  updated_at?: string | null;
  resolved_at?: string | null;
  closed_at?: string | null;
  last_activity_at?: string | null;
  due_date?: string | null;
  description?: string;
  labels?: string[];
  sla?: Record<string, unknown>;
  version?: number;
}

export interface ServiceDeskTicketListResponse {
  total: number;
  count?: number;
  page?: number;
  page_size?: number;
  tickets: ServiceDeskTicket[];
}

export type TicketCreatePayload = import('@/shared/api/generated/api').ServiceDeskTicketsCreateApiArg['ticketCreateRequest'];

export interface ServiceDeskTicketQueryParams {
  search?: string;
  q?: string;
  page?: number;
  page_size?: number;
  status?: string;
  category_id?: number;
  priority_id?: number;
  assignee_id?: number;
  requester_id?: number;
  status_id?: number;
  system_state?: ServiceDeskTicketsRetrieveApiArg['systemState'];
  ticket_type?: ServiceDeskTicketsRetrieveApiArg['ticketType'];
  team_id?: number;
  impact?: ServiceDeskTicketsRetrieveApiArg['impact'];
  urgency?: ServiceDeskTicketsRetrieveApiArg['urgency'];
  source?: ServiceDeskTicketsRetrieveApiArg['source'];
  created_at_gte?: string;
  /** Exclusive end instant. */
  created_at_lt?: string;
  updated_at_gte?: string;
  /** Exclusive end instant. */
  updated_at_lt?: string;
  resolution_due_at_gte?: string;
  /** Exclusive end instant. */
  resolution_due_at_lt?: string;
  key?: string;
  label?: string;
  resource_type?: string;
  resource_id?: string;
  parent_key?: string;
  external_reference?: string;
  resolution_code?: ServiceDeskTicketsRetrieveApiArg['resolutionCode'];
  unassigned?: boolean;
  /** Unfinished and past the resolution SLA or the due date. */
  overdue?: boolean;
  no_team?: boolean;
  watcher_id?: number;
  ordering?: string;
}
