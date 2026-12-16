/** The largest page the API serves (`page_size` above it is refused). */
export const MAX_PAGE_SIZE = 100;
/** Safety stop: 100 pages of 100 lines. A requisition never comes near it; a broken `next` link cannot loop forever. */
export const MAX_PAGES = 100;

export interface FetchedPage<T> {
  rows: T[];
  count: number;
  hasNext: boolean;
}

/**
 * Every row of a paginated list, read page by page. Rows are kept once by id, so a row that moved to the next page
 * while reading (another person added a line) is not listed twice.
 */
export async function collectPages<T extends { id: number }>(
  fetchPage: (page: number, pageSize: number) => Promise<FetchedPage<T>>,
): Promise<{ rows: T[]; count: number }> {
  const byId = new Map<number, T>();
  let count = 0;
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await fetchPage(page, MAX_PAGE_SIZE);
    count = result.count;
    result.rows.forEach((row) => {
      if (!byId.has(row.id)) byId.set(row.id, row);
    });
    if (!result.hasNext || result.rows.length === 0) break;
  }
  return { rows: [...byId.values()], count: Math.max(count, byId.size) };
}
