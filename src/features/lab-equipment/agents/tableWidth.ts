import type { ColumnsType } from '@/components/ui/controls';

const FLEXIBLE = 220;

/** The width at which a table scrolls sideways instead of squeezing the column that has no width of its own.
 * `extra`: a tick box or an arrow in front of the row. */
export function scrollWidth<Row>(columns: ColumnsType<Row>, extra = 44): { x: number } {
  return { x: columns.reduce((sum, column) => sum + (typeof column.width === 'number' ? column.width : FLEXIBLE), extra) };
}
