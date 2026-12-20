import type { ColumnsType, ColumnType } from '@/components/ui/controls';
import { isValidElement, type ReactNode } from 'react';

type Labeled<T> = ColumnType<T> & { children?: unknown; mobileLabel?: string };

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/**
 * Gives each cell a `data-label` with its column's title, so a table with
 * `tableStyles.stackOnPhone` can show every row as a card on phones, each
 * value under its label. Pass `mobileLabel` on a column to override the
 * label, or an empty string for a column that needs none (actions, selection).
 */
export function stackOnPhone<T>(columns: ColumnsType<T>): ColumnsType<T> {
  return columns.map((column) => {
    const col = column as Labeled<T>;
    const label = col.mobileLabel ?? textOf(typeof col.title === 'function' ? null : (col.title as ReactNode));
    const original = col.onCell;
    return {
      ...col,
      onCell: (record: T, index?: number) => ({
        ...(original ? original(record, index) : {}),
        'data-label': label,
      }),
    } as ColumnType<T>;
  });
}
