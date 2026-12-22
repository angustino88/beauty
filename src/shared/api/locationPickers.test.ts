import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchLocationList, locationPickerArgs, LOCATION_LIST_MAX_PAGES } from './locationPickers.ts';

test('a picker reads the first list page by name and searches the same list', () => {
  assert.deepEqual(locationPickerArgs(''), { q: undefined, ordering: 'name', pageSize: 100 });
  assert.deepEqual(locationPickerArgs(' lab '), { q: 'lab', ordering: 'name', pageSize: 100 });
});

test('fetchLocationList reads every page of the room list', async () => {
  const calls: Array<Record<string, string | number>> = [];
  const result = await fetchLocationList(async ({ url, params }) => {
    assert.equal(url, '/api/labs/rooms');
    calls.push(params);
    const page = Number(params.page);
    return {
      data: {
        data: [{ id: page, sku: `R-${page}`, name: page === 2 ? '' : `Room ${page}` }],
        meta: { pagination: { next: page < 2 ? 'next' : null } },
      },
    };
  }, '/api/labs/rooms');
  assert.deepEqual(calls, [
    { ordering: 'name', page: 1, page_size: 100 },
    { ordering: 'name', page: 2, page_size: 100 },
  ]);
  assert.deepEqual(result.data, [
    { id: 1, sku: 'R-1', name: 'Room 1' },
    { id: 2, sku: 'R-2', name: 'R-2' },
  ]);
});

test('fetchLocationList stops at the page limit and passes an error on', async () => {
  let pages = 0;
  const full = await fetchLocationList(async () => {
    pages += 1;
    return { data: { data: [{ id: pages, sku: null, name: 'x' }], meta: { pagination: { next: 'more' } } } };
  }, '/api/labs/stations');
  assert.equal(pages, LOCATION_LIST_MAX_PAGES);
  assert.equal(full.data?.length, LOCATION_LIST_MAX_PAGES);

  const failed = await fetchLocationList(async () => ({ error: { status: 400 } }), '/api/labs/stations');
  assert.deepEqual(failed, { error: { status: 400 } });
});
