import dayjs from 'dayjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQueueQueryParams,
  countActiveQueueFilters,
  parseQueueFilters,
  savedViewQuery,
} from './queueFilters.ts';

test('parseQueueFilters reads valid request type, ownership, date, and overdue params', () => {
  const params = new URLSearchParams({
    page: '2',
    page_size: '25',
    q: 'microscope',
    state: 'active',
    type: 'service_request',
    priority: '3',
    category: '7',
    from: '2026-11-01',
    to: '2026-11-30',
    overdue: '1',
    owner: 'mine',
  });

  const parsed = parseQueueFilters(params);
  assert.equal(parsed.page, 2);
  assert.equal(parsed.pageSize, 25);
  assert.equal(parsed.searchInput, 'microscope');
  assert.equal(parsed.systemStateFilter, 'active');
  assert.equal(parsed.ticketTypeFilter, 'service_request');
  assert.equal(parsed.priorityIdFilter, 3);
  assert.equal(parsed.categoryIdFilter, 7);
  assert.equal(parsed.createdFrom, '2026-11-01');
  assert.equal(parsed.createdTo, '2026-11-30');
  assert.equal(parsed.overdueOnly, true);
  assert.equal(parsed.ownershipScope, 'mine');
  assert.equal(countActiveQueueFilters(parsed), 8);
});

test('parseQueueFilters accepts request_type alias and rejects invalid request types', () => {
  const alias = parseQueueFilters(new URLSearchParams({ request_type: 'bug' }));
  assert.equal(alias.ticketTypeFilter, 'bug');
  assert.equal(countActiveQueueFilters(alias), 1);

  const invalid = parseQueueFilters(new URLSearchParams({ type: 'unknown_kind', state: 'bogus', priority: '-1' }));
  assert.equal(invalid.ticketTypeFilter, undefined);
  assert.equal(invalid.systemStateFilter, undefined);
  assert.equal(invalid.priorityIdFilter, undefined);
  assert.equal(countActiveQueueFilters(invalid), 0);
});

test('buildQueueQueryParams maps ticket_type and ownership scope to API parameters', () => {
  const parsed = parseQueueFilters(
    new URLSearchParams({
      type: 'feature_request',
      owner: 'requested_by_me',
      overdue: '1',
    }),
  );

  const query = buildQueueQueryParams(parsed, {
    ordering: '-created_at',
    currentUserId: 42,
  });

  assert.equal(query.ticket_type, 'feature_request');
  assert.equal(query.requester_id, 42);
  assert.equal(query.assignee_id, undefined);
  assert.equal(query.unassigned, undefined);
  assert.equal(query.overdue, true);
  assert.equal(query.ordering, '-created_at');
});

test('buildQueueQueryParams sends the midnight after the last created day as the exclusive end', () => {
  const parsed = parseQueueFilters(new URLSearchParams({ from: '2026-01-01', to: '2026-01-31' }));
  const query = buildQueueQueryParams(parsed, { ordering: '-created_at', currentUserId: 42 });
  assert.equal(query.created_at_gte, dayjs('2026-01-01T00:00:00').toISOString());
  assert.equal(query.created_at_lt, dayjs('2026-02-01T00:00:00').toISOString());
});

test('savedViewQuery drops the page and ignores parameter order', () => {
  assert.equal(savedViewQuery(new URLSearchParams('state=open&page=3&owner=mine')), 'owner=mine&state=open');
  assert.equal(savedViewQuery(new URLSearchParams('page=2')), '');
});
