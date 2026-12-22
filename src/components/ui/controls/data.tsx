import * as R from 'react';
import Grid, {
  VirtualTable,
  type VirtualTableProps,
  type ColumnType as BaseColumn,
  type TableProps as BaseTable,
  type Reference,
} from '@rc-component/table';
import type { RenderExpandIconProps } from '@rc-component/table/es/interface';
import Pages, { type PaginationProps } from '@rc-component/pagination';
import en from '@rc-component/pagination/es/locale/en_US';
import { Funnel, ArrowUpDown, ArrowUp, ArrowDown, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button, Empty, Spin } from './elements';
import { Popover } from './overlays';
import { shouldVirtualize, virtualScroll as sizeVirtual } from './virtual';
export type AnyObject = object;
export type SortOrder = 'ascend' | 'descend' | null;
export type FilterValue = (R.Key | boolean)[];
export type TableCurrentDataSource<T> = { action: 'paginate' | 'sort' | 'filter'; currentDataSource: T[] };
export type TablePaginationConfig = Omit<PaginationProps, 'pageSizeOptions' | 'size' | 'showSizeChanger'> & {
  size?: string;
  pageSizeOptions?: (number | string)[];
  showSizeChanger?: boolean | object;
  position?: string[];
  placement?: string[];
  responsive?: boolean;
};
export type FilterDropdownProps = {
  selectedKeys: R.Key[];
  setSelectedKeys: (keys: R.Key[]) => void;
  confirm: (opts?: { closeDropdown?: boolean }) => void;
  clearFilters?: (opts?: { confirm?: boolean; closeDropdown?: boolean }) => void;
  close: () => void;
  visible: boolean;
  filters?: Filter[];
};
type Filter = { text: R.ReactNode; value: R.Key | boolean; children?: Filter[] };
export type SorterResult<T> = {
  column?: ColumnType<T>;
  order?: SortOrder;
  field?: BaseColumn<T>['dataIndex'];
  columnKey?: R.Key;
};
type Compare<T> = (a: T, b: T, order?: SortOrder) => number;
export type ColumnType<T = object> = Omit<BaseColumn<T>, 'title'> & {
  title?: R.ReactNode | ((info: { sortOrder?: SortOrder; sortColumn?: ColumnType<T> }) => R.ReactNode);
  hidden?: boolean;
  children?: ColumnType<T>[];
  sorter?: boolean | Compare<T> | { compare?: Compare<T>; multiple?: number };
  sortOrder?: SortOrder;
  defaultSortOrder?: SortOrder;
  sortDirections?: SortOrder[];
  showSorterTooltip?: boolean | object;
  sortIcon?: (props: { sortOrder?: SortOrder }) => R.ReactNode;
  filters?: Filter[];
  filtered?: boolean;
  filterMode?: string;
  filteredValue?: FilterValue | null;
  defaultFilteredValue?: FilterValue;
  filterMultiple?: boolean;
  filterSearch?: boolean | ((s: string, f: Filter) => boolean);
  filterOnClose?: boolean;
  onFilter?: (key: R.Key | boolean, item: T) => boolean;
  filterDropdown?: R.ReactNode | ((p: FilterDropdownProps) => R.ReactNode);
  filterDropdownProps?: { onOpenChange?: (open: boolean) => void; open?: boolean };
  filterIcon?: R.ReactNode | ((active: boolean) => R.ReactNode);
};
export type ColumnsType<T = object> = ColumnType<T>[];
export type TableColumnsType<T = object> = ColumnsType<T>;
type Filters = Record<string, FilterValue | null>;
export type TableProps<T = object> = Omit<
  BaseTable<T>,
  'data' | 'columns' | 'onChange' | 'title' | 'footer' | 'classNames' | 'styles'
> & {
  dataSource?: readonly T[];
  columns?: ColumnsType<T>;
  title?: (data: readonly T[]) => R.ReactNode;
  footer?: (data: readonly T[]) => R.ReactNode;
  loading?: boolean | { spinning?: boolean; description?: R.ReactNode; tip?: R.ReactNode };
  size?: string;
  pagination?: false | TablePaginationConfig;
  locale?: { emptyText?: R.ReactNode };
  bordered?: boolean;
  showSorterTooltip?: boolean | object;
  sortDirections?: SortOrder[];
  /**
   * Render only the rows on screen. Defaults to on for more than VIRTUAL_ROWS (virtual.ts) rows in view, unless
   * the table expands rows or replaces its body. `scroll.y` sets the list height (default 70% of the
   * window, at most 640px). Pass `virtual={false}` to keep a plain table.
   */
  virtual?: boolean;
  onChange?: (
    pagination: TablePaginationConfig,
    filters: Filters,
    sorter: SorterResult<T> | SorterResult<T>[],
    extra: TableCurrentDataSource<T>,
  ) => void;
  rowSelection?: {
    selectedRowKeys?: R.Key[];
    onChange?: (keys: R.Key[], items: T[]) => void;
    columnWidth?: number;
    preserveSelectedRowKeys?: boolean;
    getCheckboxProps?: (item: T) => R.InputHTMLAttributes<HTMLInputElement>;
  };
};
export function Pagination({
  size,
  pageSizeOptions,
  showSizeChanger,
  position,
  placement,
  responsive,
  ...p
}: TablePaginationConfig) {
  return (
    <Pages
      {...p}
      locale={en}
      prefixCls="lm-ui-pagination"
      className={cn(p.className, size && 'ui-' + size, responsive && 'ui-responsive', position?.[0], placement?.[0])}
      pageSizeOptions={pageSizeOptions?.map(Number)}
      showSizeChanger={showSizeChanger == null ? undefined : !!showSizeChanger}
      sizeChangerRender={({ size, onSizeChange, options, disabled }) => (
        <select
          disabled={disabled}
          aria-label="Page size"
          value={size}
          onChange={(e) => onSizeChange(Number(e.target.value))}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    />
  );
}
function FilterMenu<T>({
  column: c,
  value,
  apply,
}: {
  column: ColumnType<T>;
  value: FilterValue;
  apply: (v: FilterValue) => void;
}) {
  const [show, set] = R.useState(false),
    [keys, choose] = R.useState<FilterValue>([]),
    [query, search] = R.useState('');
  const active = !!value?.length || !!c.filtered;
  function toggle(open: boolean) {
    set(open);
    c.filterDropdownProps?.onOpenChange?.(open);
  }
  function confirm(next = keys, close = true) {
    apply(next);
    if (close) toggle(false);
  }
  const panel =
    typeof c.filterDropdown === 'function'
      ? c.filterDropdown({
          visible: show,
          filters: c.filters,
          selectedKeys: keys as R.Key[],
          setSelectedKeys: choose,
          confirm: (opts) => confirm(keys, opts?.closeDropdown !== false),
          clearFilters: (opts) => {
            choose([]);
            if (opts?.confirm) confirm([], opts.closeDropdown !== false);
            else if (opts?.closeDropdown) toggle(false);
          },
          close: () => toggle(false),
        })
      : c.filterDropdown;
  return (
    <Popover
      placement="bottomRight"
      trigger="click"
      open={show}
      onOpenChange={(open) => {
        if (open) {
          choose(value || []);
          search('');
        } else if (!panel && c.filterOnClose !== false && JSON.stringify(keys) !== JSON.stringify(value || []))
          apply(keys);
        toggle(open);
      }}
      content={
        panel ?? (
          <div className="ui-filter">
            {c.filterSearch && (
              <input
                className="ui-field"
                aria-label="Search filter"
                placeholder="Search"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            )}
            <div className="tw:overflow-auto tw:max-h-64">
              {c.filters
                ?.filter(
                  (f) =>
                    !query ||
                    (typeof c.filterSearch === 'function'
                      ? c.filterSearch(query, f)
                      : String(f.text).toLowerCase().includes(query.toLowerCase())),
                )
                .map((f) => (
                  <label key={String(f.value)}>
                    <input
                      type={c.filterMultiple === false ? 'radio' : 'checkbox'}
                      checked={keys.includes(f.value)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? c.filterMultiple === false
                              ? [f.value]
                              : [...keys, f.value]
                            : keys.filter((k) => k !== f.value),
                        )
                      }
                    />
                    {f.text}
                  </label>
                ))}
            </div>
            <div className="tw:flex tw:justify-between">
              <Button size="small" onClick={() => confirm([])}>
                Reset
              </Button>
              <Button size="small" type="primary" onClick={() => confirm()}>
                OK
              </Button>
            </div>
          </div>
        )
      }
    >
      <button
        type="button"
        aria-label={'Filter ' + (typeof c.title === 'string' ? c.title : 'column')}
        className={cn('lm-ui-table-filter-trigger', active && 'active')}
        onClick={(e) => e.stopPropagation()}
      >
        {typeof c.filterIcon === 'function' ? c.filterIcon(active) : (c.filterIcon ?? <Funnel size={14} />)}
      </button>
    </Popover>
  );
}
function columnKey<T>(c: ColumnType<T>, i: number) {
  return String(c.key ?? c.dataIndex ?? i);
}
// rc-table's export types VirtualTable with the plain table props; its real props add listItemHeight.
const Virtual = VirtualTable as unknown as <U>(props: VirtualTableProps<U> & R.RefAttributes<Reference>) => R.ReactElement;
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/** A table wider than its box scrolls sideways: without a link or button inside, the keyboard could not reach it. */
function useKeyboardScroll(root: R.RefObject<HTMLDivElement | null>) {
  R.useEffect(() => {
    const box = root.current?.querySelector<HTMLElement>('.lm-ui-table-body, .lm-ui-table-content');
    if (!box) return;
    const update = () => {
      const reachable = [...box.querySelectorAll(FOCUSABLE)].some((el) => !el.closest('[inert]'));
      if (box.scrollWidth > box.clientWidth && !reachable) box.tabIndex = 0;
      else box.removeAttribute('tabindex');
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  });
}

export function DataGrid<T extends object>({
  dataSource = [],
  columns = [],
  rowKey = 'key',
  pagination = {},
  rowSelection: sel,
  size,
  bordered,
  locale,
  loading,
  onChange,
  showSorterTooltip,
  sortDirections,
  className,
  ref,
  virtual,
  ...p
}: TableProps<T> & { ref?: R.Ref<Reference> }) {
  const root = R.useRef<HTMLDivElement>(null);
  useKeyboardScroll(root);
  const [localFilters, filter] = R.useState<Filters>({});
  const [localSort, sort] = R.useState<SorterResult<T>[]>(() =>
    columns
      .filter((c) => c.defaultSortOrder)
      .map((c) => ({ column: c, columnKey: c.key, field: c.dataIndex, order: c.defaultSortOrder })),
  );
  const [page, setPage] = R.useState((pagination && pagination.defaultCurrent) || 1);
  const [limit, setLimit] = R.useState((pagination && pagination.defaultPageSize) || 10);
  const filters: Filters = {};
  const controlled = columns.some((c) => 'sortOrder' in c);
  const sorted = controlled
    ? columns
        .filter((c) => c.sortOrder)
        .map((c) => ({ column: c, columnKey: c.key, field: c.dataIndex, order: c.sortOrder }))
    : localSort;
  let rows = Array.from(dataSource);
  columns.forEach((c, i) => {
    if (c.filters || c.filterDropdown || 'filteredValue' in c) {
      const k = columnKey(c, i),
        v = 'filteredValue' in c ? c.filteredValue : k in localFilters ? localFilters[k] : c.defaultFilteredValue;
      filters[k] = v?.length ? v : null;
      if (v?.length && c.onFilter) rows = rows.filter((row) => v.some((key) => c.onFilter?.(key, row)));
    }
  });
  for (const s of [...sorted].reverse()) {
    const a = s.column?.sorter,
      cmp = typeof a === 'function' ? a : typeof a === 'object' ? a.compare : null;
    if (cmp && s.order) rows.sort((x, y) => cmp(x, y, s.order) * (s.order === 'descend' ? -1 : 1));
  }
  const pager = pagination || {},
    pageSize = pager.pageSize ?? limit,
    total = pager.total ?? rows.length;
  const current = Math.max(1, Math.min(pager.current ?? page, Math.ceil(total / pageSize)));
  const visible =
    pagination && total <= rows.length ? rows.slice((current - 1) * pageSize, current * pageSize) : rows;
  function emit(
    action: TableCurrentDataSource<T>['action'],
    next = current,
    count = pageSize,
    values = filters,
    orders: SorterResult<T>[] = sorted,
  ) {
    setPage(next);
    setLimit(count);
    onChange?.(
      { ...pager, current: next, pageSize: count, total },
      values,
      orders.length > 1 ? orders : (orders[0] ?? {}),
      { action, currentDataSource: rows },
    );
  }
  const cols: BaseColumn<T>[] = columns
    .filter((c) => !c.hidden)
    .map((c, i) => {
      const k = columnKey(c, i),
        order = sorted.find((s) => String(s.columnKey ?? s.field) === k)?.order;
      const title =
        typeof c.title === 'function' ? c.title({ sortOrder: order, sortColumn: sorted[0]?.column }) : c.title;
      const hasFilter = !!(c.filters || c.filterDropdown);
      function cycle() {
        const dirs = c.sortDirections ?? sortDirections ?? ['ascend', 'descend'];
        const direction = dirs[order ? dirs.indexOf(order) + 1 : 0];
        const rest =
          typeof c.sorter === 'object' && c.sorter.multiple ? sorted.filter((x) => String(x.columnKey) !== k) : [];
        const next = direction
          ? [...rest, { column: c, columnKey: c.key ?? k, field: c.dataIndex, order: direction }]
          : rest;
        sort(next);
        emit('sort', current, pageSize, filters, next);
      }
      const sortIcon =
        c.sortIcon?.({ sortOrder: order }) ??
        (order === 'ascend' ? (
          <ArrowUp size={14} aria-hidden="true" />
        ) : order ? (
          <ArrowDown size={14} aria-hidden="true" />
        ) : (
          <ArrowUpDown size={14} aria-hidden="true" />
        ));
      // Number columns are right-aligned, so their arrow goes before the label
      // and the label stays flush with the figures below it.
      const label = c.sorter ? (
        <button
          title={showSorterTooltip === false ? undefined : 'Change sorting'}
          className={cn('lm-ui-table-column-sorters', order && 'lm-ui-table-column-sorters-active')}
          type="button"
          onClick={cycle}
        >
          {c.align === 'right' && <span className="lm-ui-table-sort-icon">{sortIcon}</span>}
          <span className="lm-ui-table-column-sorters-title">{title}</span>
          {c.align !== 'right' && <span className="lm-ui-table-sort-icon">{sortIcon}</span>}
        </button>
      ) : (
        title
      );
      const ariaSort = c.sorter ? (order === 'ascend' ? 'ascending' : order === 'descend' ? 'descending' : 'none') : undefined;
      return {
        ...c,
        onHeaderCell: (column: BaseColumn<T>) => ({
          ...(c.onHeaderCell?.(column as Parameters<NonNullable<typeof c.onHeaderCell>>[0]) ?? {}),
          ...(ariaSort ? { 'aria-sort': ariaSort } : {}),
        }),
        title: hasFilter ? (
          <div className="lm-ui-table-filter-column">
            <span className="lm-ui-table-column-title">{label}</span>
            <FilterMenu
              column={c}
              value={filters[k] ?? []}
              apply={(v) => {
                const next = { ...filters, [k]: v.length ? v : null };
                filter(next);
                emit('filter', 1, pageSize, next);
              }}
            />
          </div>
        ) : (
          label
        ),
      };
    });
  const keyOf = (row: T, i: number): R.Key =>
    typeof rowKey === 'function' ? rowKey(row, i) : (row[rowKey as keyof T] as R.Key);
  const selected = new Set(sel?.selectedRowKeys);
  if (sel) {
    const keys = visible.map(keyOf).filter((_, i) => !sel.getCheckboxProps?.(visible[i]).disabled);
    function toggle(list: R.Key[], checked: boolean) {
      const next = new Set(selected);
      list.forEach((k) => (checked ? next.add(k) : next.delete(k)));
      sel?.onChange?.(
        [...next],
        rows.filter((x, i) => next.has(keyOf(x, i))),
      );
    }
    cols.unshift({
      key: 'select',
      width: sel.columnWidth ?? 42,
      title: (
        <input
          type="checkbox"
          aria-label="Select page"
          ref={(el) => {
            if (el) el.indeterminate = keys.some((k) => selected.has(k)) && !keys.every((k) => selected.has(k));
          }}
          checked={!!keys.length && keys.every((k) => selected.has(k))}
          onChange={(e) => toggle(keys, e.target.checked)}
        />
      ),
      render: (_, row, i) => (
        <input
          type="checkbox"
          aria-label="Select row"
          {...sel.getCheckboxProps?.(row)}
          checked={selected.has(keyOf(row, i))}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => toggle([keyOf(row, i)], e.target.checked)}
        />
      ),
    });
  }
  const busy = typeof loading === 'object' ? loading.spinning : loading;
  const isVirtual = shouldVirtualize({ virtual, rows: visible.length, expandable: p.expandable, customBody: p.components?.body });
  const rowClassName = (r: T, i: number, l: number) =>
    cn(
      typeof p.rowClassName === 'function' ? p.rowClassName(r, i, l) : p.rowClassName,
      selected.has(keyOf(r, i)) && 'lm-ui-table-row-selected',
    );
  // A narrow chevron column for expandable rows; rc-table's own icon is an
  // empty span and its column would take any spare width.
  const expandable = p.expandable && {
    columnWidth: 44,
    expandIcon: ExpandIcon<T>,
    ...p.expandable,
  };
  const virtualScroll = isVirtual
    ? { ...p.scroll, ...sizeVirtual(p.scroll, cols.map((c) => c.width), window.innerHeight) }
    : undefined;
  return (
    <div
      ref={root}
      className={cn('lm-ui-table-wrapper', className, bordered && 'ui-bordered', size && 'ui-' + size)}
      aria-busy={!!busy}
    >
      <Spin spinning={!!busy} delay={120} description={typeof loading === 'object' ? loading.tip : undefined}>
      {isVirtual ? (
        <Virtual<T>
          {...p}
          ref={ref}
          prefixCls="lm-ui-table"
          className="lm-ui-table-virtual"
          rowKey={rowKey}
          columns={cols}
          data={visible}
          scroll={virtualScroll!}
          sticky={undefined}
          listItemHeight={size === 'small' ? 40 : 48}
          emptyText={locale?.emptyText ?? <Empty />}
          rowClassName={rowClassName}
        />
      ) : (
        <Grid<T>
          {...p}
          expandable={expandable}
          ref={ref}
          prefixCls="lm-ui-table"
          rowKey={rowKey}
          columns={cols}
          data={visible}
          emptyText={locale?.emptyText ?? <Empty />}
          rowClassName={rowClassName}
          measureRowRender={inertMeasureRow}
        />
      )}
      </Spin>
      {pagination && total > 0 && (
        <Pagination
          {...pager}
          className={cn('lm-ui-table-pagination', pager.className)}
          current={current}
          pageSize={pageSize}
          total={total}
          onChange={(n, count) => {
            pager.onChange?.(n, count);
            emit('paginate', n, count);
          }}
        />
      )}
    </div>
  );
}

/** The hidden row that measures widths repeats every header, filter buttons included: keep it out of the tab order. */
function inertMeasureRow(row: R.ReactNode) {
  return R.isValidElement<R.HTMLAttributes<HTMLElement>>(row) ? R.cloneElement(row, { inert: true }) : row;
}

function ExpandIcon<T>({ expanded, expandable, record, onExpand }: RenderExpandIconProps<T>) {
  if (!expandable) return null;
  return (
    <button
      type="button"
      className="lm-ui-table-row-expand"
      aria-expanded={expanded}
      aria-label={expanded ? 'Hide details' : 'Show details'}
      onClick={(event) => {
        event.stopPropagation();
        onExpand(record, event);
      }}
    >
      <ChevronRight size={16} aria-hidden="true" className={cn('lm-ui-table-row-expand-icon', expanded && 'lm-ui-table-row-expand-open')} />
    </button>
  );
}
