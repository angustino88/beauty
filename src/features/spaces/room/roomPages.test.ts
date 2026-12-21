import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchAllRoomPages, ROOM_LIST_MAX_PAGES } from './roomPages.ts';

const page = (ids: number[], count: number) => ({
  data: {
    data: ids.map((id) => ({ id, sku: `RM-${id}`, name: `Room ${id}` })),
    meta: { pagination: { count, next: null } },
  },
});

test('fetchAllRoomPages reads every page, so a room past the first 100 is in the list', async () => {
  const calls: Array<Record<string, string | number>> = [];
  const ids = Array.from({ length: 250 }, (_, i) => i + 1);
  const result = await fetchAllRoomPages(async ({ url, params }) => {
    assert.equal(url, '/api/labs/rooms');
    calls.push(params);
    const n = Number(params.page);
    return page(ids.slice((n - 1) * 100, n * 100), ids.length);
  }, '/api/labs/rooms', { ordering: 'id' });

  assert.deepEqual(
    calls.map((c) => c.page),
    [1, 2, 3],
  );
  assert.ok(calls.every((c) => c.page_size === 100 && c.ordering === 'id'));
  assert.equal(result.data?.data.length, 250);
  assert.equal(result.data?.total_count, 250);
  assert.ok(result.data?.data.some((room) => room.id === 201));
  assert.deepEqual(result.data?.data.slice(0, 2).map((room) => room.id), [1, 2]);
});

test('fetchAllRoomPages reads one page when everything fits on it', async () => {
  let calls = 0;
  const result = await fetchAllRoomPages(async () => {
    calls += 1;
    return page([1, 2, 3], 3);
  }, '/api/labs/dashboard/rooms');
  assert.equal(calls, 1);
  assert.equal(result.data?.data.length, 3);
});

test('fetchAllRoomPages keeps a room once when it shifts between pages', async () => {
  const shifted = await fetchAllRoomPages(async ({ params }) => {
    return Number(params.page) === 1 ? page([1, 2], 150) : page([2, 3], 150);
  }, '/api/labs/rooms');
  assert.deepEqual(shifted.data?.data.map((room) => room.id), [1, 2, 3]);
});

test('fetchAllRoomPages passes an error on and stops at the page limit', async () => {
  const failed = await fetchAllRoomPages(async ({ params }) =>
    Number(params.page) === 2 ? { error: { status: 500 } } : page([1], 150),
  '/api/labs/rooms');
  assert.deepEqual(failed, { error: { status: 500 } });

  let calls = 0;
  await fetchAllRoomPages(async () => {
    calls += 1;
    return page([calls], 1_000_000);
  }, '/api/labs/rooms');
  assert.equal(calls, ROOM_LIST_MAX_PAGES);
});
