/**
 * Room and station pickers.
 *
 * `/api/labs/rooms/options` and `/api/labs/stations/options` are large selectors: they answer only
 * with a typed search or a parent filter and give `400 invalid_query` otherwise (OPT-11). A picker
 * that shows rooms or stations before the user types reads the first page of the list instead,
 * sorted by name; typing searches the same list.
 */

/** Largest page the list endpoints serve. */
export const LOCATION_PICKER_PAGE_SIZE = 100;

/** Query for the first page of `/api/labs/rooms` or `/api/labs/stations` in a picker. */
export function locationPickerArgs(search: string | undefined) {
  return { q: search?.trim() || undefined, ordering: 'name', pageSize: LOCATION_PICKER_PAGE_SIZE };
}

/** Pages read at most for a full reference list: the same 1,000 rows the selectors returned. */
export const LOCATION_LIST_MAX_PAGES = 10;

export interface LocationListItem {
  id: number;
  sku: string | null;
  name: string;
}

type ListFetch<E> = (args: { url: string; params: Record<string, string | number> }) =>
  | { data?: unknown; error?: E }
  | PromiseLike<{ data?: unknown; error?: E }>;

/**
 * Every room or station, sorted by name, for column filters and other lists that hold them all.
 * Reads `/api/labs/rooms` or `/api/labs/stations` page by page, up to {@link LOCATION_LIST_MAX_PAGES}.
 */
export async function fetchLocationList<E>(
  fetch: ListFetch<E>,
  url: '/api/labs/rooms' | '/api/labs/stations',
): Promise<{ data: LocationListItem[]; error?: undefined } | { data?: undefined; error: E }> {
  const items: LocationListItem[] = [];
  for (let page = 1; page <= LOCATION_LIST_MAX_PAGES; page += 1) {
    const response = await fetch({ url, params: { ordering: 'name', page, page_size: LOCATION_PICKER_PAGE_SIZE } });
    if (response.error) return { error: response.error };
    const body = (response.data ?? {}) as { data?: unknown; meta?: { pagination?: { next?: string | null } } };
    const rows = Array.isArray(body.data) ? (body.data as Array<Record<string, unknown>>) : [];
    for (const row of rows) {
      items.push({
        id: Number(row.id),
        sku: row.sku == null ? null : String(row.sku),
        name: String(row.name || row.sku || row.id),
      });
    }
    if (!rows.length || !body.meta?.pagination?.next) break;
  }
  return { data: items };
}
