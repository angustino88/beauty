import { useCallback, useState } from 'react';
// eslint-disable-next-line no-restricted-imports -- the one place that wraps antd's Table
import { Table as AntTable, type GetRef, type TableProps } from 'antd';
import type { AnyObject } from 'antd/es/_util/type';

/** The nearest ancestor that scrolls vertically: the page's content area, a modal body or a drawer. */
function scrollParent(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
  }
  return null;
}

/**
 * antd's Table with its header row pinned by default: in a long list the column names stay at the top of whatever
 * scrolls (the page, a modal or a drawer). Pass `sticky` to change the offset, or `sticky={false}` to turn it off.
 */
export function PinnedTable<RecordType extends AnyObject = AnyObject>({ sticky, ...props }: TableProps<RecordType>) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const measure = useCallback((table: GetRef<typeof AntTable> | null) => {
    if (table?.nativeElement) setContainer(scrollParent(table.nativeElement));
  }, []);

  return (
    <AntTable<RecordType>
      {...props}
      ref={measure}
      sticky={sticky ?? { offsetHeader: 0, getContainer: () => container ?? window }}
    />
  );
}
