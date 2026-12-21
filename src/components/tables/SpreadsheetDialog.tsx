import {
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Button, Pagination } from '@/components/ui/controls';
import type { ColumnType, ColumnsType } from '@/components/ui/controls';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CheckOutlined, CopyOutlined } from '@/shared/icons';
import { cellRef, columnLetter, moveCell, readCellValue, sheetColumns, toTsv, type CellPosition } from './spreadsheet';
import styles from './SpreadsheetDialog.module.css';

export interface SpreadsheetDialogProps<T extends object> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Dialog title, e.g. "Rooms". */
  title: string;
  /** The table's columns. Leaf columns are shown in order, without `excludeKeys`. */
  columns: ColumnsType<T>;
  /** Column keys left out of the sheet, such as row actions or thumbnails. */
  excludeKeys?: string[];
  /** The rows of the current page. */
  rows: readonly T[];
  rowKey: (record: T) => string | number;
  loading?: boolean;
  page: number;
  pageSize: number;
  total: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number, pageSize: number) => void;
  /** Singular and plural nouns for the row count, e.g. "room" and "rooms". */
  itemLabel: string;
  itemPlural: string;
}

const DEFAULT_WIDTH = 160;
const MIN_WIDTH = 56;
const MAX_WIDTH = 720;
const clampWidth = (width: number) => Math.round(Math.min(Math.max(width, MIN_WIDTH), MAX_WIDTH));
const keyOf = <T,>(column: ColumnType<T>, index: number) => String(column.key ?? column.dataIndex ?? index);
const baseWidth = <T,>(column: ColumnType<T>) => {
  const width = typeof column.width === 'number' ? column.width : Number.parseFloat(String(column.width ?? ''));
  return Number.isFinite(width) ? clampWidth(width) : DEFAULT_WIDTH;
};

function headerOf<T>(column: ColumnType<T>): ReactNode {
  return typeof column.title === 'function' ? column.title({}) : column.title;
}

/** Render a cell the way the table does, but as one line of content. */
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

/** A large popup that shows a table's page as a spreadsheet: lettered columns,
    numbered rows, gridlines, a sticky header, an active cell you move with the
    keyboard, resizable columns and copy that pastes into Excel. */
export function SpreadsheetDialog<T extends object>({
  open,
  onOpenChange,
  title,
  columns,
  excludeKeys = [],
  rows,
  rowKey,
  loading = false,
  page,
  pageSize,
  total,
  pageSizeOptions = [10, 25, 50, 100],
  onPageChange,
  itemLabel,
  itemPlural,
}: SpreadsheetDialogProps<T>) {
  const leaves = useMemo(() => sheetColumns(columns, excludeKeys), [columns, excludeKeys]);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [resizing, setResizing] = useState<string | null>(null);
  const [activeCell, setActiveCell] = useState<CellPosition>({ row: 0, column: 0 });
  const [copied, setCopied] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const formulaRef = useRef<HTMLSpanElement>(null);
  const copiedTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const hasCells = rows.length > 0 && leaves.length > 0;
  // A new page may be shorter than the last one: keep the active cell inside it.
  const active = hasCells
    ? { row: Math.min(activeCell.row, rows.length - 1), column: Math.min(activeCell.column, leaves.length - 1) }
    : null;
  const activeId = active ? `sheet-cell-${active.row}-${active.column}` : undefined;
  const widthOf = (column: ColumnType<T>, index: number) => widths[keyOf(column, index)] ?? baseWidth(column);
  const tableWidth = 52 + leaves.reduce((sum, column, index) => sum + widthOf(column, index), 0);
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, (page - 1) * pageSize + rows.length);
  const range = total === 0 ? `No ${itemPlural}` : `${first.toLocaleString()}–${last.toLocaleString()} of ${total.toLocaleString()} ${total === 1 ? itemLabel : itemPlural}`;

  // Mirror the active cell's text in the formula bar and keep the cell in view.
  useLayoutEffect(() => {
    if (!open) return;
    const cell = activeId ? gridRef.current?.querySelector(`#${activeId}`) : null;
    if (formulaRef.current) {
      const text = cellText(cell);
      formulaRef.current.textContent = text || (cell ? 'Empty cell' : '');
      formulaRef.current.dataset.empty = String(!text);
    }
    cell?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [open, activeId, rows, leaves]);

  const select = (position: CellPosition) => setActiveCell(position);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!active || event.target !== event.currentTarget) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === 'c') {
      if (window.getSelection()?.toString()) return;
      event.preventDefault();
      void copyText(cellText(gridRef.current?.querySelector(`#${activeId}`)));
      return;
    }
    const visibleRows = Math.max(1, Math.floor((event.currentTarget.clientHeight - 58) / 32) - 1);
    const next = moveCell(active, event.key, { rows: rows.length, columns: leaves.length, page: visibleRows }, mod);
    if (!next) return;
    event.preventDefault();
    select(next);
  };

  const handleCellMouseDown = (event: MouseEvent<HTMLTableCellElement>, position: CellPosition) => {
    select(position);
    const target = event.target as HTMLElement;
    // Let links and buttons inside a cell keep their own focus and clicks.
    if (target.closest('a, button, input, select, textarea, [role="button"]')) return;
    event.preventDefault();
    gridRef.current?.focus({ preventScroll: true });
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
    const parts = grid.querySelectorAll<HTMLElement>(`[data-col="${index}"] .${styles.cellInner}, [data-col="${index}"] .${styles.headLabel}`);
    let widest = 0;
    parts.forEach((part) => {
      const padding = part.classList.contains(styles.headLabel) ? 22 : 2;
      widest = Math.max(widest, part.scrollWidth + padding);
    });
    if (widest) setWidths((current) => ({ ...current, [key]: clampWidth(widest) }));
  };

  const copyPage = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const header = leaves.map((_, index) => cellText(grid.querySelector(`th[data-col="${index}"] .${styles.headLabel}`)));
    const body = Array.from(grid.querySelectorAll('tbody tr')).map((row) =>
      leaves.map((_, index) => cellText(row.querySelector(`td[data-col="${index}"]`))));
    if (!(await copyText(toTsv([header, ...body])))) return;
    setCopied(true);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="xl"
        className="tw:h-[min(92dvh,980px)] tw:max-h-[92dvh] tw:max-w-[min(1680px,calc(100vw-2rem))] tw:overflow-hidden"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          gridRef.current?.focus({ preventScroll: true });
        }}
      >
        <DialogHeader className="tw:gap-3">
          <div className="tw:flex tw:min-w-0 tw:flex-col tw:gap-1">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {range}. Click a cell or use the arrow keys to move, and press Ctrl+C to copy it.
            </DialogDescription>
          </div>
          <div className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-center tw:gap-2">
            <div className={`${styles.formulaBar} tw:flex-[1_1_360px]`} aria-live="polite">
              <span className={styles.nameBox} aria-label="Active cell">{active ? cellRef(active.row, active.column) : '—'}</span>
              <span className={styles.fx} aria-hidden>fx</span>
              <span ref={formulaRef} className={styles.formulaValue} data-empty="true" />
            </div>
            <Button icon={copied ? <CheckOutlined aria-hidden /> : <CopyOutlined aria-hidden />} onClick={() => void copyPage()} disabled={!hasCells}>
              {copied ? 'Copied' : 'Copy page'}
            </Button>
          </div>
        </DialogHeader>

        <div
          ref={gridRef}
          className={styles.sheet}
          role="grid"
          tabIndex={0}
          aria-label={`${title} spreadsheet`}
          aria-rowcount={rows.length + 1}
          aria-colcount={leaves.length + 1}
          aria-activedescendant={activeId}
          aria-busy={loading}
          data-loading={loading && rows.length > 0 ? 'true' : undefined}
          onKeyDown={handleKeyDown}
        >
          <table className={styles.table} role="presentation" style={{ width: tableWidth }}>
            <colgroup>
              <col style={{ width: 52 }} />
              {leaves.map((column, index) => <col key={keyOf(column, index)} style={{ width: widthOf(column, index) }} />)}
            </colgroup>
            <thead role="rowgroup">
              <tr role="presentation">
                <th className={styles.corner} aria-hidden />
                {leaves.map((column, index) => (
                  <th key={keyOf(column, index)} className={styles.letter} data-active={active?.column === index || undefined} aria-hidden>
                    {columnLetter(index)}
                  </th>
                ))}
              </tr>
              <tr role="row" aria-rowindex={1}>
                <th className={styles.cornerHead} role="columnheader" aria-label="Row number" />
                {leaves.map((column, index) => {
                  const key = keyOf(column, index);
                  const align = column.align === 'right' || column.align === 'end' ? 'right' : column.align === 'center' ? 'center' : undefined;
                  return (
                    <th key={key} className={styles.head} role="columnheader" data-col={index} scope="col">
                      <div className={styles.headInner} data-align={align}>
                        <span className={styles.headLabel}>{headerOf(column) ?? key}</span>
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
            <tbody role="rowgroup" className={styles.body}>
              {rows.map((record, rowIndex) => (
                <tr key={rowKey(record)} role="row" aria-rowindex={rowIndex + 2} className={styles.row} data-active={active?.row === rowIndex || undefined}>
                  <th className={styles.gutter} role="rowheader" scope="row">{first + rowIndex}</th>
                  {leaves.map((column, columnIndex) => {
                    const isActive = active?.row === rowIndex && active.column === columnIndex;
                    const align = column.align === 'right' || column.align === 'end' ? 'right' : column.align === 'center' ? 'center' : undefined;
                    return (
                      <td
                        key={keyOf(column, columnIndex)}
                        id={`sheet-cell-${rowIndex}-${columnIndex}`}
                        className={styles.cell}
                        role="gridcell"
                        aria-selected={isActive}
                        data-col={columnIndex}
                        data-active={isActive || undefined}
                        onMouseDown={(event) => handleCellMouseDown(event, { row: rowIndex, column: columnIndex })}
                      >
                        <div className={styles.cellInner} data-align={align}>{cellContent(column, record, rowIndex)}</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className={styles.message} role="status">{loading ? `Loading ${itemPlural}…` : `No ${itemPlural} to show.`}</div>
          )}
        </div>

        <footer className={`${styles.footer} tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:border-0 tw:border-t tw:border-solid tw:border-border tw:bg-surface-subtle tw:px-4 tw:py-3 tw:sm:px-6 tw:rounded-b-lg`}>
          <span className="tw:text-sm tw:text-muted-foreground">
            {range} · {leaves.length} {leaves.length === 1 ? 'column' : 'columns'}
          </span>
          <Pagination
            total={total}
            current={page}
            pageSize={pageSize}
            pageSizeOptions={pageSizeOptions}
            showSizeChanger
            onChange={(nextPage, nextSize) => onPageChange(nextSize === pageSize ? nextPage : 1, nextSize)}
          />
        </footer>
      </DialogContent>
    </Dialog>
  );
}
