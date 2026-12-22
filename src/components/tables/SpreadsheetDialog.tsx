import {
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronUp, FunnelX, Maximize2, Minimize2, PanelLeft, Search, WrapText, X } from 'lucide-react';
import { Button, Pagination } from '@/components/ui/controls';
import type { ColumnType, ColumnsType } from '@/components/ui/controls';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { CheckOutlined, CopyOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import {
  cellRef,
  columnLetter,
  columnStats,
  compareCells,
  moveCell,
  normalizeText,
  readCellValue,
  sheetColumns,
  toTsv,
  type CellPosition,
} from './spreadsheet';
import { SpreadsheetColumnFilter, type FilterValue } from './SpreadsheetColumnFilter';
import styles from './SpreadsheetDialog.module.css';

export interface SpreadsheetPagination {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number, pageSize: number) => void;
  pageSizeOptions?: number[];
}

export interface SpreadsheetDialogProps<T extends object> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Dialog title, e.g. "Rooms". */
  title: string;
  /** The table's columns. Leaf columns are shown in order, without `excludeKeys`. */
  columns: ColumnsType<T>;
  /** Column keys left out of the sheet, such as row actions or thumbnails. */
  excludeKeys?: readonly string[];
  /** The rows the table holds: its current page when `pagination` is given, otherwise all of them. */
  rows: readonly T[];
  rowKey: (record: T) => string | number;
  loading?: boolean;
  /** Server paging shared with the table. Without it the popup pages `rows` itself, 100 at a time. */
  pagination?: SpreadsheetPagination;
  /** Singular and plural nouns for the row count, e.g. "room" and "rooms". */
  itemLabel: string;
  itemPlural: string;
}

type SortState = { column: number; direction: 'asc' | 'desc'; order: string[]; rows: readonly unknown[] };

const GUTTER_WIDTH = 52;
const DEFAULT_WIDTH = 160;
const MIN_WIDTH = 56;
const MAX_WIDTH = 720;
const LOCAL_PAGE_SIZE = 100;
// Row actions, thumbnails and selection checkboxes don't belong in a spreadsheet.
const DEFAULT_EXCLUDED_KEYS = ['actions', 'action', 'image', 'thumbnail', 'operation', 'operations'];
const clampWidth = (width: number) => Math.round(Math.min(Math.max(width, MIN_WIDTH), MAX_WIDTH));
const keyOf = <T,>(column: ColumnType<T>, index: number) => String(column.key ?? column.dataIndex ?? index);
const baseWidth = <T,>(column: ColumnType<T>) => {
  const width = typeof column.width === 'number' ? column.width : Number.parseFloat(String(column.width ?? ''));
  return Number.isFinite(width) ? clampWidth(width) : DEFAULT_WIDTH;
};
const alignOf = <T,>(column: ColumnType<T>) =>
  column.align === 'right' || column.align === 'end' ? 'right' : column.align === 'center' ? 'center' : undefined;
const formatNumber = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });

function headerOf<T>(column: ColumnType<T>): ReactNode {
  return typeof column.title === 'function' ? column.title({}) : column.title;
}

/** Render a cell the way the table does. */
function cellContent<T>(column: ColumnType<T>, record: T, index: number): ReactNode {
  const value = readCellValue(record, column.dataIndex);
  const output: unknown = column.render ? column.render(value, record, index) : value;
  if (output == null || output === false || output === '') return null;
  if (output === true) return 'Yes';
  if (typeof output === 'string' || typeof output === 'number' || isValidElement(output) || Array.isArray(output)) return output as ReactNode;
  // rc-table lets render return { children, props }.
  if (typeof output === 'object' && 'children' in output) return (output as { children: ReactNode }).children;
  return null;
}

const cellText = (element: Element | null | undefined) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function copyText(text: string) {
  try {
    await navigator.clipboard?.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** A quiet toolbar button: an icon, with a label when `text` is given, and a pressed state for toggles. */
function ToolButton({ label, onClick, pressed, text, children }: { label: string; onClick: () => void; pressed?: boolean; text?: string; children: ReactNode }) {
  return (
    <button type="button" className={styles.tool} aria-pressed={pressed} aria-label={text ? undefined : label} title={label} onClick={onClick}>
      {children}
      {text && <span>{text}</span>}
    </button>
  );
}

/** A large popup that shows a table as a spreadsheet: lettered columns, numbered
    rows, gridlines, a sticky header, an active cell moved with the keyboard,
    search, sorting, a frozen first column, wrap, full screen, column totals,
    resizable columns and copy that pastes into Excel. */
export function SpreadsheetDialog<T extends object>(props: SpreadsheetDialogProps<T>) {
  const [fullScreen, setFullScreen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        size="xl"
        className={cn(
          'tw:h-[min(92dvh,980px)] tw:max-h-[92dvh] tw:max-w-[min(1680px,calc(100vw-2rem))] tw:overflow-hidden',
          fullScreen && 'tw:h-dvh tw:max-h-dvh tw:w-screen tw:max-w-none tw:rounded-none tw:border-0',
        )}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          gridRef.current?.focus({ preventScroll: true });
        }}
        onEscapeKeyDown={(event) => {
          // Escape in a search box with text clears it instead of closing the popup.
          const input = searchRef.current;
          if (input && document.activeElement === input && input.value) event.preventDefault();
        }}
      >
        <SheetView {...props} fullScreen={fullScreen} onFullScreenChange={setFullScreen} searchRef={searchRef} gridRef={gridRef} />
      </DialogContent>
    </Dialog>
  );
}

type SheetViewProps<T extends object> = SpreadsheetDialogProps<T> & {
  fullScreen: boolean;
  onFullScreenChange: (fullScreen: boolean) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  gridRef: RefObject<HTMLDivElement | null>;
};

const rowsOf = (grid: HTMLElement | null) => Array.from(grid?.querySelectorAll<HTMLTableRowElement>('tbody tr') ?? []);
const cellOf = (row: Element, column: number) => row.querySelector(`td[data-col="${column}"]`);

/** The search box keeps its own text, so typing redraws only the box; the grid
    searches once the typing pauses. */
function SheetSearch({
  inputRef,
  onSearch,
  onFindNext,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onSearch: (text: string) => void;
  onFindNext: (backwards: boolean) => void;
}) {
  const [value, setValue] = useState('');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const change = (next: string, now = false) => {
    setValue(next);
    window.clearTimeout(timer.current);
    if (now) onSearch(next);
    else timer.current = window.setTimeout(() => onSearch(next), 180);
  };

  return (
    <label className={styles.search}>
      <Search aria-hidden className={styles.searchIcon} />
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder="Search every column"
        aria-label="Search every column"
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            // Search at once, then step to the next match after the grid has updated.
            window.clearTimeout(timer.current);
            onSearch(value);
            const backwards = event.shiftKey;
            window.requestAnimationFrame(() => onFindNext(backwards));
          }
          if (event.key === 'Escape' && value) change('', true);
        }}
      />
      {value && (
        <button type="button" className={styles.searchClear} aria-label="Clear search" onClick={() => { change('', true); inputRef.current?.focus(); }}>
          <X aria-hidden />
        </button>
      )}
    </label>
  );
}

/** The popup's content. It mounts on open, so search, sort and the active cell start fresh each time. */
function SheetView<T extends object>({
  title,
  columns,
  excludeKeys,
  rows,
  rowKey,
  loading = false,
  pagination,
  itemLabel,
  itemPlural,
  fullScreen,
  onFullScreenChange,
  searchRef,
  gridRef,
}: SheetViewProps<T>) {
  const leaves = useMemo(() => sheetColumns(columns, excludeKeys ?? DEFAULT_EXCLUDED_KEYS), [columns, excludeKeys]);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [resizing, setResizing] = useState<string | null>(null);
  const [activeCell, setActiveCell] = useState<CellPosition>({ row: 0, column: 0 });
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortState | null>(null);
  // Column filters, Excel's AutoFilter: for each filtered column, the cell texts to keep.
  const [columnFilters, setColumnFilters] = useState<Record<number, ReadonlySet<string>>>({});
  const [freeze, setFreeze] = useState(true);
  const [wrap, setWrap] = useState(false);
  const [localPage, setLocalPage] = useState({ page: 1, pageSize: LOCAL_PAGE_SIZE });
  const formulaRef = useRef<HTMLSpanElement>(null);
  const statsRef = useRef<HTMLSpanElement>(null);
  const matchRef = useRef<HTMLSpanElement>(null);
  const copiedTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  // Paging: the table's own, or 100 rows at a time from everything the table holds.
  const localPageNumber = Math.min(localPage.page, Math.max(1, Math.ceil(rows.length / localPage.pageSize)));
  const paging: SpreadsheetPagination = pagination ?? {
    page: localPageNumber,
    pageSize: localPage.pageSize,
    total: rows.length,
    pageSizeOptions: [50, 100, 250, 500],
    onChange: (page, pageSize) => setLocalPage({ page, pageSize }),
  };
  const pageRows = useMemo(
    () => (pagination ? rows : rows.slice((localPageNumber - 1) * localPage.pageSize, localPageNumber * localPage.pageSize)),
    [pagination, rows, localPageNumber, localPage.pageSize],
  );

  // Sorting reorders the rows on screen. New data drops it, since its order was read from the old rows.
  const activeSort = sort && sort.rows === pageRows ? sort : null;
  const displayRows = useMemo(() => {
    if (!activeSort) return pageRows;
    const position = new Map(activeSort.order.map((key, index) => [key, index]));
    return [...pageRows].sort((a, b) => (position.get(String(rowKey(a))) ?? 0) - (position.get(String(rowKey(b))) ?? 0));
  }, [activeSort, pageRows, rowKey]);

  const hasCells = displayRows.length > 0 && leaves.length > 0;
  // A new page may be shorter than the last one: keep the active cell inside it.
  const activeRow = hasCells ? Math.min(activeCell.row, displayRows.length - 1) : -1;
  const activeColumn = hasCells ? Math.min(activeCell.column, leaves.length - 1) : -1;
  const active = hasCells ? { row: activeRow, column: activeColumn } : null;
  const activeId = active ? `sheet-cell-${active.row}-${active.column}` : undefined;
  const widthOf = (column: ColumnType<T>, index: number) => widths[keyOf(column, index)] ?? baseWidth(column);
  const tableWidth = GUTTER_WIDTH + leaves.reduce((sum, column, index) => sum + widthOf(column, index), 0);
  const firstIndex = (paging.page - 1) * paging.pageSize;
  const range = paging.total === 0
    ? `No ${itemPlural}`
    : `${(firstIndex + 1).toLocaleString()}–${(firstIndex + pageRows.length).toLocaleString()} of ${paging.total.toLocaleString()} ${paging.total === 1 ? itemLabel : itemPlural}`;
  const findText = normalizeText(query);
  const filteredColumns = Object.keys(columnFilters).map(Number);
  const frozenWidth = leaves[0] ? widthOf(leaves[0], 0) : 0;
  // Search and filters work on the rows loaded here; say so when the table has more on other pages.
  const searchScope = pagination && paging.total > pageRows.length && (findText || filteredColumns.length)
    ? `Only this page's ${pageRows.length.toLocaleString()} rows are searched. Show up to 100 rows per page to search more.`
    : '';

  // The body is drawn once per page, sort or column change. Moving the active cell,
  // searching and filtering then only change attributes on the cells already drawn.
  const body = useMemo(() => {
    const sourceIndex = new Map(pageRows.map((record, index) => [record, index]));
    return displayRows.map((record, rowIndex) => {
      const recordKey = String(rowKey(record));
      // Row numbers follow the source order, so they stay with their rows when sorted.
      const source = sourceIndex.get(record) ?? rowIndex;
      return (
        <tr key={recordKey} role="row" aria-rowindex={rowIndex + 2} className={styles.row} data-row={rowIndex} data-key={recordKey}>
          <th className={styles.gutter} role="rowheader" scope="row">{firstIndex + source + 1}</th>
          {leaves.map((column, columnIndex) => (
            <td
              key={keyOf(column, columnIndex)}
              id={`sheet-cell-${rowIndex}-${columnIndex}`}
              className={styles.cell}
              role="gridcell"
              aria-selected={false}
              data-row={rowIndex}
              data-col={columnIndex}
            >
              <div className={styles.cellInner} data-align={alignOf(column)}>{cellContent(column, record, source)}</div>
            </td>
          ))}
        </tr>
      );
    });
  }, [displayRows, pageRows, leaves, rowKey, firstIndex]);

  // Search and filters: mark matching cells and hide the rows that don't match.
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const filtered = Object.entries(columnFilters).map(([column, keep]) => [Number(column), keep] as const);
    let matches = 0;
    let matchedRows = 0;
    let shownRows = 0;
    const all = rowsOf(grid);
    for (const row of all) {
      let rowMatches = false;
      row.querySelectorAll<HTMLElement>('td[data-col]').forEach((cell) => {
        const hit = findText !== '' && normalizeText(cell.textContent).includes(findText);
        if (hit !== cell.hasAttribute('data-match')) cell.toggleAttribute('data-match', hit);
        if (hit) {
          matches += 1;
          rowMatches = true;
        }
      });
      const kept = filtered.every(([column, keep]) => keep.has(cellText(cellOf(row, column))));
      const hidden = (findText !== '' && !rowMatches) || !kept;
      if (row.hidden !== hidden) row.hidden = hidden;
      if (rowMatches && kept) matchedRows += 1;
      if (!hidden) shownRows += 1;
    }
    if (matchRef.current) {
      const found = !findText ? '' : matches
        ? `${matches.toLocaleString()} ${matches === 1 ? 'match' : 'matches'} in ${matchedRows.toLocaleString()} ${matchedRows === 1 ? 'row' : 'rows'}`
        : 'No matches';
      const showing = filtered.length ? `Showing ${shownRows.toLocaleString()} of ${all.length.toLocaleString()} rows` : '';
      matchRef.current.textContent = [showing, found].filter(Boolean).join(' · ');
    }
  }, [gridRef, body, findText, columnFilters]);

  // The active cell: outline it, mirror it in the formula bar, total its column and keep it in view.
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.querySelectorAll('tbody [data-active]').forEach((element) => {
      element.removeAttribute('data-active');
      if (element.tagName === 'TD') element.setAttribute('aria-selected', 'false');
    });
    const cell = activeRow >= 0 ? grid.querySelector<HTMLElement>(`#sheet-cell-${activeRow}-${activeColumn}`) : null;
    const row = cell?.closest('tr');
    const shown = Boolean(cell) && !row?.hidden;
    if (cell && row) {
      cell.setAttribute('data-active', 'true');
      cell.setAttribute('aria-selected', 'true');
      row.setAttribute('data-active', 'true');
    }
    if (formulaRef.current) {
      const text = shown ? cellText(cell) : '';
      formulaRef.current.textContent = text || (shown ? 'Empty cell' : '');
      formulaRef.current.dataset.empty = String(!text);
    }
    if (statsRef.current) {
      let summary = '';
      if (shown) {
        const texts = rowsOf(grid).filter((item) => !item.hidden).map((item) => cellText(cellOf(item, activeColumn)));
        const stats = columnStats(texts);
        const letter = columnLetter(activeColumn);
        summary = stats.kind === 'number'
          ? `${letter}: Sum ${formatNumber(stats.sum)} · Average ${formatNumber(stats.average)} · Min ${formatNumber(stats.min)} · Max ${formatNumber(stats.max)}`
          : `${letter}: ${stats.filled.toLocaleString()} of ${stats.count.toLocaleString()} filled`;
      }
      statsRef.current.textContent = summary;
    }
    if (shown) cell?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [gridRef, body, activeRow, activeColumn, findText, columnFilters]);

  const findNext = (backwards = false) => {
    const cells = Array.from(gridRef.current?.querySelectorAll<HTMLElement>('tbody tr:not([hidden]) td[data-match]') ?? []);
    if (!cells.length) return;
    const positions = cells.map((cell) => ({ row: Number(cell.dataset.row), column: Number(cell.dataset.col) }));
    const isAfter = (p: CellPosition) => !active || p.row > active.row || (p.row === active.row && p.column > active.column);
    const isBefore = (p: CellPosition) => !active || p.row < active.row || (p.row === active.row && p.column < active.column);
    const next = backwards
      ? [...positions].reverse().find(isBefore) ?? positions[positions.length - 1]
      : positions.find(isAfter) ?? positions[0];
    setActiveCell(next);
  };

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!active || event.target !== event.currentTarget) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === 'c') {
      if (window.getSelection()?.toString()) return;
      event.preventDefault();
      void copyText(cellText(gridRef.current?.querySelector(`#${activeId}`)));
      return;
    }
    // Move through the rows on screen, skipping those the search or a filter hides.
    const visible = rowsOf(gridRef.current).filter((row) => !row.hidden).map((row) => Number(row.dataset.row));
    if (!visible.length) return;
    const at = Math.max(0, visible.findIndex((row) => row >= active.row));
    const perPage = Math.max(1, Math.floor((event.currentTarget.clientHeight - 58) / 32) - 1);
    const next = moveCell({ row: at, column: active.column }, event.key, { rows: visible.length, columns: leaves.length, page: perPage }, mod);
    if (!next) return;
    event.preventDefault();
    setActiveCell({ row: visible[next.row], column: next.column });
  };

  const handleViewKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    }
  };

  /** One handler for every cell: pick the cell under the pointer. */
  const handleGridMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const cell = target.closest<HTMLElement>('td[data-col]');
    if (!cell) return;
    setActiveCell({ row: Number(cell.dataset.row), column: Number(cell.dataset.col) });
    // Let links and buttons inside a cell keep their own focus and clicks.
    if (target.closest('a, button, input, select, textarea, [role="button"]')) return;
    event.preventDefault();
    gridRef.current?.focus({ preventScroll: true });
  };

  const toggleSort = (column: number) => {
    sortBy(column, activeSort?.column !== column ? 'asc' : activeSort.direction === 'asc' ? 'desc' : null);
  };

  const sortBy = (column: number, direction: 'asc' | 'desc' | null) => {
    if (!direction) {
      setSort(null);
      return;
    }
    const original = new Map(pageRows.map((record, index) => [String(rowKey(record)), index]));
    const entries = rowsOf(gridRef.current)
      .map((row) => ({ key: row.dataset.key ?? '', text: cellText(cellOf(row, column)) }))
      .sort((a, b) => {
        const order = compareCells(a.text, b.text);
        // Empty cells stay last either way; ties keep the source order.
        const directed = !a.text || !b.text || direction === 'asc' ? order : -order;
        return directed || (original.get(a.key) ?? 0) - (original.get(b.key) ?? 0);
      });
    setSort({ column, direction, order: entries.map((entry) => entry.key), rows: pageRows });
  };

  /** A column's values on screen and how often each appears, for its filter menu. */
  const readColumnValues = (column: number): FilterValue[] => {
    const counts = new Map<string, number>();
    for (const row of rowsOf(gridRef.current)) {
      const text = cellText(cellOf(row, column));
      counts.set(text, (counts.get(text) ?? 0) + 1);
    }
    // Values the filter keeps but this page lacks still show, so they can be unticked.
    for (const text of columnFilters[column] ?? []) if (!counts.has(text)) counts.set(text, 0);
    return [...counts].map(([text, count]) => ({ text, count })).sort((a, b) => compareCells(a.text, b.text));
  };

  const applyColumnFilter = (column: number, keep: Set<string> | undefined) => {
    setColumnFilters((current) => {
      const next = { ...current };
      if (keep) next[column] = keep;
      else delete next[column];
      return next;
    });
  };

  const startResize = (event: PointerEvent<HTMLDivElement>, key: string, startWidth: number) => {
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget;
    const startX = event.clientX;
    handle.setPointerCapture(event.pointerId);
    setResizing(key);
    const move = (moveEvent: globalThis.PointerEvent) => {
      setWidths((current) => ({ ...current, [key]: clampWidth(startWidth + moveEvent.clientX - startX) }));
    };
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
      setResizing(null);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  };

  /** Double-click a column edge to fit the widest cell, as in Excel. */
  const autoFit = (key: string, index: number) => {
    const grid = gridRef.current;
    if (!grid) return;
    const parts = grid.querySelectorAll<HTMLElement>(`td[data-col="${index}"] .${styles.cellInner}, th[data-col="${index}"] .${styles.headLabel}`);
    let widest = 0;
    parts.forEach((part) => {
      const extra = part.classList.contains(styles.headLabel) ? 44 : 2;
      widest = Math.max(widest, part.scrollWidth + extra);
    });
    if (widest) setWidths((current) => ({ ...current, [key]: clampWidth(widest) }));
  };

  const copyRows = async () => {
    const header = leaves.map((_, index) => cellText(gridRef.current?.querySelector(`th[data-col="${index}"] .${styles.headLabel}`)));
    const lines = rowsOf(gridRef.current).filter((row) => !row.hidden).map((row) =>
      leaves.map((_, index) => cellText(cellOf(row, index))));
    if (!(await copyText(toTsv([header, ...lines])))) return;
    setCopied(true);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col" onKeyDown={handleViewKeyDown}>
      <header className="tw:flex tw:shrink-0 tw:flex-col tw:gap-3 tw:border-0 tw:border-b tw:border-solid tw:border-border tw:px-4 tw:py-4 tw:pr-14 tw:sm:pl-6">
        <div className="tw:flex tw:min-w-0 tw:items-start tw:gap-3">
          <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-1">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {range}. Click a cell or use the arrow keys to move. Ctrl+F searches and Ctrl+C copies the cell.
            </DialogDescription>
          </div>
          <ToolButton label={fullScreen ? 'Exit full screen' : 'Full screen'} onClick={() => onFullScreenChange(!fullScreen)}>
            {fullScreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
          </ToolButton>
        </div>

        <div className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-center tw:gap-2">
          <SheetSearch inputRef={searchRef} onSearch={setQuery} onFindNext={findNext} />
          <span ref={matchRef} className={styles.matches} aria-live="polite" />
          {findText && (
            <span className="tw:flex tw:items-center">
              <ToolButton label="Previous match (Shift+Enter)" onClick={() => findNext(true)}><ChevronUp aria-hidden /></ToolButton>
              <ToolButton label="Next match (Enter)" onClick={() => findNext()}><ChevronDown aria-hidden /></ToolButton>
            </span>
          )}
          <div className="tw:ml-auto tw:flex tw:flex-wrap tw:items-center tw:gap-1">
            {filteredColumns.length > 0 && (
              <ToolButton label="Show every row again" text={`Clear ${filteredColumns.length === 1 ? 'filter' : `${filteredColumns.length} filters`}`} onClick={() => setColumnFilters({})}>
                <FunnelX aria-hidden />
              </ToolButton>
            )}
            <ToolButton label="Keep the first column in view while scrolling sideways" pressed={freeze} text="Freeze first column" onClick={() => setFreeze(!freeze)}>
              <PanelLeft aria-hidden />
            </ToolButton>
            <ToolButton label="Show long text on several lines" pressed={wrap} text="Wrap text" onClick={() => setWrap(!wrap)}>
              <WrapText aria-hidden />
            </ToolButton>
            <Button icon={copied ? <CheckOutlined aria-hidden /> : <CopyOutlined aria-hidden />} onClick={() => void copyRows()} disabled={!hasCells}>
              {copied ? 'Copied' : 'Copy rows'}
            </Button>
          </div>
        </div>
        {searchScope && <p className={styles.scopeNote}>{searchScope}</p>}

        <div className={styles.formulaBar}>
          <span className={styles.nameBox} aria-label="Active cell">{active ? cellRef(firstIndex + active.row, active.column) : '—'}</span>
          <span className={styles.fx} aria-hidden>fx</span>
          <span ref={formulaRef} className={styles.formulaValue} data-empty="true" />
        </div>
      </header>

      <div
        ref={gridRef}
        className={styles.sheet}
        role="grid"
        tabIndex={0}
        aria-label={`${title} spreadsheet`}
        aria-rowcount={displayRows.length + 1}
        aria-colcount={leaves.length + 1}
        aria-activedescendant={activeId}
        aria-busy={loading}
        data-loading={loading && displayRows.length > 0 ? 'true' : undefined}
        data-freeze={freeze && leaves.length > 1 ? 'true' : undefined}
        data-wrap={wrap ? 'true' : undefined}
        style={{ ['--sheet-freeze-w' as string]: `${frozenWidth}px` }}
        onKeyDown={handleGridKeyDown}
        onMouseDown={handleGridMouseDown}
      >
        <table className={styles.table} role="presentation" style={{ width: tableWidth }}>
          <colgroup>
            <col style={{ width: GUTTER_WIDTH }} />
            {leaves.map((column, index) => <col key={keyOf(column, index)} style={{ width: widthOf(column, index) }} />)}
          </colgroup>
          <thead role="rowgroup">
            <tr role="presentation">
              <th className={styles.corner} aria-hidden />
              {leaves.map((column, index) => (
                <th key={keyOf(column, index)} className={styles.letter} data-col={index} data-active={active?.column === index || undefined} aria-hidden>
                  {columnLetter(index)}
                </th>
              ))}
            </tr>
            <tr role="row" aria-rowindex={1}>
              <th className={styles.cornerHead} role="columnheader" aria-label="Row number" />
              {leaves.map((column, index) => {
                const key = keyOf(column, index);
                const sorted = activeSort?.column === index ? activeSort.direction : undefined;
                const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
                return (
                  <th
                    key={key}
                    className={styles.head}
                    role="columnheader"
                    data-col={index}
                    scope="col"
                    aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                  >
                    <div className={styles.headCell}>
                      <button
                        type="button"
                        className={styles.headInner}
                        data-align={alignOf(column)}
                        data-sorted={sorted ? 'true' : undefined}
                        title="Sort the rows on screen by this column"
                        onClick={() => toggleSort(index)}
                      >
                        <span className={styles.headLabel}>{headerOf(column) ?? key}</span>
                        <SortIcon aria-hidden className={styles.sortIcon} />
                      </button>
                      <SpreadsheetColumnFilter
                        label={typeof column.title === 'string' ? column.title : `column ${columnLetter(index)}`}
                        selected={columnFilters[index]}
                        readValues={() => readColumnValues(index)}
                        onApply={(keep) => applyColumnFilter(index, keep)}
                        onSort={(direction) => sortBy(index, direction)}
                      />
                    </div>
                    <div
                      className={styles.resizer}
                      data-dragging={resizing === key || undefined}
                      aria-hidden
                      title="Drag to resize, double-click to fit"
                      onPointerDown={(event) => startResize(event, key, widthOf(column, index))}
                      onDoubleClick={() => autoFit(key, index)}
                    />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody role="rowgroup" className={styles.body}>{body}</tbody>
        </table>
        {displayRows.length === 0 && (
          <div className={styles.message} role="status">{loading ? `Loading ${itemPlural}…` : `No ${itemPlural} to show.`}</div>
        )}
      </div>

      <footer className={`${styles.footer} tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-x-4 tw:gap-y-2 tw:border-0 tw:border-t tw:border-solid tw:border-border tw:bg-surface-subtle tw:px-4 tw:py-2.5 tw:sm:px-6`}>
        <span className="tw:text-sm tw:text-muted-foreground">
          {range} · {leaves.length} {leaves.length === 1 ? 'column' : 'columns'}
        </span>
        <span ref={statsRef} className={styles.stats} aria-live="polite" />
        {(paging.total > paging.pageSize || paging.page > 1) && (
          <Pagination
            className="tw:ml-auto"
            total={paging.total}
            current={paging.page}
            pageSize={paging.pageSize}
            pageSizeOptions={paging.pageSizeOptions ?? [10, 25, 50, 100]}
            showSizeChanger
            onChange={(nextPage, nextSize) => paging.onChange(nextSize === paging.pageSize ? nextPage : 1, nextSize)}
          />
        )}
      </footer>
    </div>
  );
}
