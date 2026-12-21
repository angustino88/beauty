import type { ColumnsType } from '@/components/ui/controls';

// Pinned metadata and actions can consume the entire phone viewport.
// Lead with the record and its state, retaining every other column in order.
export function phoneColumns<T>(columns: ColumnsType<T>): ColumnsType<T> {
  const rank = (key: unknown) => key === 'name' ? 0 : key === 'status' ? 1 : 2;
  return columns
    .map(column => ({
      ...column,
      fixed: undefined,
      width: column.key === 'name' ? 158 : column.key === 'status' ? 142 : column.width,
    }))
    .sort((a, b) => rank(a.key) - rank(b.key));
}
