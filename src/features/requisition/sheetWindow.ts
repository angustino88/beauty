/** Which rows of a long sheet are in the page; the rest are empty space of the same height. */

/** Sheets up to this many lines are rendered whole. */
export const WINDOW_ROWS = 100;
/** Rows kept ready above and below the visible ones. */
const OVERSCAN = 15;

export interface RowWindow {
  /** First row rendered. */
  start: number;
  /** One past the last row rendered. */
  end: number;
}

export type WindowPart = { kind: 'row'; index: number } | { kind: 'gap'; from: number; rows: number };

/** The rows to render for a scroll position, in steps of ten so that scrolling a little changes nothing. */
export function rowWindow(scrollTop: number, viewHeight: number, rowHeight: number, count: number): RowWindow {
  if (count <= WINDOW_ROWS) return { start: 0, end: count };
  const first = Math.floor(Math.max(0, scrollTop) / rowHeight);
  const last = Math.ceil((Math.max(0, scrollTop) + viewHeight) / rowHeight);
  return {
    start: Math.max(0, Math.min(count, Math.floor((first - OVERSCAN) / 10) * 10)),
    end: Math.min(count, Math.ceil((last + OVERSCAN) / 10) * 10),
  };
}

/** The table body for a window: its rows, the rows in `keep` (the cursor, an open editor) and the gaps between them. */
export function windowParts(count: number, window: RowWindow, keep: readonly number[] = []): WindowPart[] {
  const start = Math.min(window.start, count);
  const end = Math.min(window.end, count);
  const outside = [...new Set(keep)].filter((index) => index >= 0 && index < count && (index < start || index >= end));
  const shown = [...outside, ...Array.from({ length: Math.max(0, end - start) }, (_, offset) => start + offset)].sort((a, b) => a - b);
  const parts: WindowPart[] = [];
  let next = 0;
  for (const index of shown) {
    if (index > next) parts.push({ kind: 'gap', from: next, rows: index - next });
    parts.push({ kind: 'row', index });
    next = index + 1;
  }
  if (next < count) parts.push({ kind: 'gap', from: next, rows: count - next });
  return parts;
}
