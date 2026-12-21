import type { IRoom, IRoomListResponse } from './types';
import { mapRoomListApiResponse } from './mapper.ts';

/** Largest page `/api/labs/rooms` and `/api/labs/dashboard/rooms` serve (`max_page_size` on the backend). */
export const ROOM_PAGE_SIZE = 100;

/** Pages read at most for one full room list: 20,000 rooms, far past any real site. */
export const ROOM_LIST_MAX_PAGES = 200;

type PageFetch<E> = (args: { url: string; params: Record<string, string | number> }) =>
  | { data?: unknown; error?: E }
  | PromiseLike<{ data?: unknown; error?: E }>;

/**
 * Every room a paginated room list holds, in the list's own order.
 *
 * Reads the first page, then the rest in parallel once its `count` says how many there are, so a site with
 * 300 rooms costs one round trip more than one with 30. A room that moves between pages while they load is
 * kept once.
 */
export async function fetchAllRoomPages<E>(
  fetch: PageFetch<E>,
  url: string,
  params: Record<string, string | number> = {},
): Promise<{ data: IRoomListResponse; error?: undefined } | { data?: undefined; error: E }> {
  const read = async (page: number) => {
    const response = await fetch({ url, params: { ...params, page, page_size: ROOM_PAGE_SIZE } });
    return response.error ? { error: response.error } : { batch: mapRoomListApiResponse(response.data) };
  };

  const first = await read(1);
  if ('error' in first) return { error: first.error as E };

  const total = first.batch.total_count;
  const pages = Math.min(ROOM_LIST_MAX_PAGES, Math.ceil(total / ROOM_PAGE_SIZE));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => read(i + 2)));

  const rooms: IRoom[] = [];
  const seen = new Set<number>();
  for (const result of [first, ...rest]) {
    if ('error' in result) return { error: result.error as E };
    for (const room of result.batch.data) {
      if (seen.has(room.id)) continue;
      seen.add(room.id);
      rooms.push(room);
    }
  }
  return { data: { total_count: Math.max(total, rooms.length), data: rooms } };
}
