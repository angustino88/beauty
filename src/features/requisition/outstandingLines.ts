import { collectPages } from './pagedList.ts';
import type { IOutstandingLine, IOutstandingLineResponse } from './types';

type FetchLines = (query: { page: number; page_size: number; requisition_id: number }) => Promise<IOutstandingLineResponse>;

/** Every line still expected on these requisitions, however many pages the server needs for them. */
export async function outstandingLinesOf(requisitionIds: readonly number[], fetchLines: FetchLines): Promise<IOutstandingLine[]> {
  const results = await Promise.all(
    [...new Set(requisitionIds)].map((requisitionId) =>
      collectPages<IOutstandingLine>(async (page, pageSize) => {
        const result = await fetchLines({ page, page_size: pageSize, requisition_id: requisitionId });
        return { rows: result.data, count: result.count, hasNext: page * pageSize < result.count };
      }),
    ),
  );
  return results.flatMap((result) => result.rows);
}

/** Ids of the lines that open a requisition's block: the server lists a requisition's lines one after another. */
export function firstLineIds(lines: readonly IOutstandingLine[]): ReadonlySet<number> {
  return new Set(lines.filter((line, index) => line.requisition.id !== lines[index - 1]?.requisition.id).map((line) => line.id));
}
