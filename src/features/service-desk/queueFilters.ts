import dayjs from 'dayjs';
import { TICKET_TYPE_OPTIONS } from './ticketPresentation.ts';
import type { ServiceDeskTicketQueryParams } from './types.ts';

type TicketTypeValue = NonNullable<ServiceDeskTicketQueryParams['ticket_type']>;

export type OwnershipScope = 'all' | 'mine' | 'unassigned' | 'requested_by_me';
export type QueueSystemState = 'open' | 'active' | 'waiting' | 'done';

export interface ParsedQueueFilters {
  page: number;
  pageSize: number;
  searchInput: string;
  systemStateFilter?: QueueSystemState;
  ticketTypeFilter?: TicketTypeValue;
  priorityIdFilter?: number;
  categoryIdFilter?: number;
  createdFrom?: string;
  createdTo?: string;
  overdueOnly: boolean;
  ownershipScope: OwnershipScope;
}

const VALID_PAGE_SIZES = new Set([5, 10, 25, 50]);
const VALID_SYSTEM_STATES = new Set<QueueSystemState>(['open', 'active', 'waiting', 'done']);
const VALID_TICKET_TYPES = new Set<string>(TICKET_TYPE_OPTIONS.map((option) => option.value));

export function positiveInteger(value: string | null): number | undefined {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

/** A `YYYY-MM-DD` query value, or undefined when missing or not a real date. */
export function isoDay(value: string | null): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).isValid() ? value : undefined;
}

export function parseQueueFilters(params: URLSearchParams): ParsedQueueFilters {
  const page = positiveInteger(params.get('page')) ?? 1;
  const size = Number(params.get('page_size'));
  const pageSize = VALID_PAGE_SIZES.has(size) ? size : 10;
  const searchInput = params.get('q') ?? '';

  const state = params.get('state');
  const systemStateFilter =
    state && VALID_SYSTEM_STATES.has(state as QueueSystemState)
      ? (state as QueueSystemState)
      : undefined;

  const rawType = params.get('type') ?? params.get('request_type');
  const ticketTypeFilter = rawType && VALID_TICKET_TYPES.has(rawType) ? (rawType as TicketTypeValue) : undefined;

  const priorityIdFilter = positiveInteger(params.get('priority'));
  const categoryIdFilter = positiveInteger(params.get('category'));
  const createdFrom = isoDay(params.get('from'));
  const createdTo = isoDay(params.get('to'));
  const overdueOnly = params.get('overdue') === '1';

  const owner = params.get('owner');
  const ownershipScope: OwnershipScope =
    owner === 'unassigned' || owner === 'mine' || owner === 'requested_by_me' ? owner : 'all';

  return {
    page,
    pageSize,
    searchInput,
    systemStateFilter,
    ticketTypeFilter,
    priorityIdFilter,
    categoryIdFilter,
    createdFrom,
    createdTo,
    overdueOnly,
    ownershipScope,
  };
}

export function countActiveQueueFilters(filters: ParsedQueueFilters): number {
  let count = 0;
  if (filters.searchInput) count += 1;
  if (filters.systemStateFilter) count += 1;
  if (filters.ticketTypeFilter) count += 1;
  if (filters.priorityIdFilter !== undefined) count += 1;
  if (filters.categoryIdFilter !== undefined) count += 1;
  if (filters.createdFrom || filters.createdTo) count += 1;
  if (filters.overdueOnly) count += 1;
  if (filters.ownershipScope !== 'all') count += 1;
  return count;
}

export function buildQueueQueryParams(
  filters: ParsedQueueFilters,
  options: { ordering?: string; currentUserId?: number | null },
): ServiceDeskTicketQueryParams {
  const query: ServiceDeskTicketQueryParams = {
    page: filters.page,
    page_size: filters.pageSize,
    search: filters.searchInput || undefined,
    system_state: filters.systemStateFilter,
    ticket_type: filters.ticketTypeFilter,
    priority_id: filters.priorityIdFilter,
    category_id: filters.categoryIdFilter,
    created_at_gte: filters.createdFrom ? dayjs(filters.createdFrom).startOf('day').toISOString() : undefined,
    created_at_lt: filters.createdTo ? dayjs(filters.createdTo).add(1, 'day').startOf('day').toISOString() : undefined,
    ordering: options.ordering,
    overdue: filters.overdueOnly || undefined,
  };

  if (filters.ownershipScope === 'mine' && options.currentUserId) {
    query.assignee_id = options.currentUserId;
  } else if (filters.ownershipScope === 'unassigned') {
    query.unassigned = true;
  } else if (filters.ownershipScope === 'requested_by_me' && options.currentUserId) {
    query.requester_id = options.currentUserId;
  }

  return query;
}

/** The filters and sorting to keep in a saved view: no page number, always in the same order. */
export function savedViewQuery(params: URLSearchParams): string {
  const kept = new URLSearchParams(params);
  kept.delete('page');
  kept.sort();
  return kept.toString();
}
