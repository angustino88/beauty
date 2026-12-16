import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PAGES, collectPages } from './pagedList.ts';

const rows = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ id: from + i }));

test('collectPages reads every page until there is no next one', async () => {
  const asked: number[] = [];
  const result = await collectPages(async (page, pageSize) => {
    asked.push(page);
    assert.equal(pageSize, 100);
    const all = rows(1, 250);
    const slice = all.slice((page - 1) * pageSize, page * pageSize);
    return { rows: slice, count: all.length, hasNext: page * pageSize < all.length };
  });
  assert.deepEqual(asked, [1, 2, 3]);
  assert.equal(result.rows.length, 250);
  assert.equal(result.count, 250);
});

test('collectPages keeps a row once when it shifts to the next page while reading', async () => {
  const pages = [rows(1, 100), rows(100, 150)];
  const result = await collectPages(async (page) => ({ rows: pages[page - 1], count: 151, hasNext: page === 1 }));
  assert.equal(result.rows.length, 150);
  assert.deepEqual(result.rows.slice(98, 101).map(({ id }) => id), [99, 100, 101]);
});

test('collectPages stops on an empty page or after the safety limit', async () => {
  let calls = 0;
  await collectPages(async () => {
    calls += 1;
    return { rows: [], count: 5, hasNext: true };
  });
  assert.equal(calls, 1);
  calls = 0;
  await collectPages(async (page) => {
    calls += 1;
    return { rows: [{ id: page }], count: 1_000_000, hasNext: true };
  });
  assert.equal(calls, MAX_PAGES);
});

test('collectPages passes a failed page on to the caller', async () => {
  await assert.rejects(
    collectPages(async (page) => {
      if (page === 2) throw new Error('403');
      return { rows: rows(1, 100), count: 200, hasNext: true };
    }),
    /403/,
  );
});
