/** Above this many rows in view, tables render virtually (only the rows on screen). */
export const VIRTUAL_ROWS = 150;

type VirtualInput = {
  virtual?: boolean;
  rows: number;
  /** Expandable rows and replaced bodies (drag-sort rows, editable rows) need the plain table. */
  expandable?: unknown;
  customBody?: unknown;
};

export function shouldVirtualize({ virtual, rows, expandable, customBody }: VirtualInput): boolean {
  if (virtual !== undefined) return virtual;
  return rows > VIRTUAL_ROWS && !expandable && !customBody;
}

type Width = number | string | undefined;

/**
 * A virtual table scrolls inside itself and needs numbers for its size. Height: the caller's, or 70%
 * of the window up to 640px. Width: the caller's number; for a non-numeric width (e.g. 'max-content')
 * the sum of the column widths, counting 140px for a column without one; with none, 1, which lets
 * the columns share the table's width.
 */
export function virtualScroll(scroll: { x?: Width | true; y?: Width } | undefined, widths: Width[], windowHeight: number) {
  const y = typeof scroll?.y === 'number' ? scroll.y : Math.min(640, Math.round(windowHeight * 0.7));
  const x =
    typeof scroll?.x === 'number'
      ? scroll.x
      : scroll?.x
        ? widths.reduce<number>((sum, w) => sum + (typeof w === 'number' ? w : 140), 0)
        : 1;
  return { x, y };
}
