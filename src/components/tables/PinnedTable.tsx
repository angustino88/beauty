import { useCallback, useState } from 'react';
import type { Reference } from "@rc-component/table";
import { DataGrid, type TableProps } from "@/components/ui/controls/data";
/** The nearest ancestor that scrolls vertically: the page's content area, a modal body or a drawer. */
function scrollParent(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
  }
  return null;
}

/**
 * Data grid with its header row pinned by default: in a long list the column names stay at the top of whatever
 * scrolls (the page, a modal or a drawer). Pass `sticky` to change the offset, or `sticky={false}` to turn it off.
 */
export function PinnedTable<RecordType extends object = object>({ sticky, ...props }: TableProps<RecordType>) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const measure = useCallback((table: Reference | null) => {
    if (table?.nativeElement) setContainer(scrollParent(table.nativeElement));
  }, []);

  return (
    <DataGrid<RecordType>
      {...props}
      ref={measure}
      sticky={sticky ?? { offsetHeader: 0, getContainer: () => container ?? window }}
    />
  );
}
