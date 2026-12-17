import type { FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { collectPages, type FetchedPage } from './pagedList.ts';

type FetchResult = { data?: unknown; error?: FetchBaseQueryError };
type FetchWithBQ = (arg: FetchArgs) => FetchResult | PromiseLike<FetchResult>;

/**
 * Every row of a register list, read page by page with the same filters as the paged list. The registers use it
 * when a filter or sort runs in the browser (dates, amounts), so the result and its count still cover every page.
 */
export async function readEveryPage<T extends { id: number }>(
  fetchWithBQ: FetchWithBQ,
  url: string,
  params: Record<string, unknown>,
  map: (raw: unknown, page: number, pageSize: number) => FetchedPage<T>,
): Promise<{ data: T[] } | { error: FetchBaseQueryError }> {
  let failure: FetchBaseQueryError | null = null;
  const { rows } = await collectPages<T>(async (page, pageSize) => {
    if (failure) return { rows: [], count: 0, hasNext: false };
    const result = await fetchWithBQ({ url, params: { ...params, page, page_size: pageSize } });
    if (result.error) {
      failure = result.error;
      return { rows: [], count: 0, hasNext: false };
    }
    return map(result.data, page, pageSize);
  });
  return failure ? { error: failure } : { data: rows };
}
