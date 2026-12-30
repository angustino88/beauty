import React, { useMemo, useState } from 'react';
import { Button, Checkbox, Input, Modal, Select, Upload } from '@/components/ui/controls';
import type { ColumnsType, UploadFile } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { InboxOutlined } from '@/shared/icons';
import { InlineAlert, notify } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import styles from './ImportLinesModal.module.css';
import type { IRequisitionPriority, SheetField } from '../types';
import { SHEET_COLUMNS, columnOf, displayValue, parseTsv, MAX_REQUISITION_LINES, type NewLine } from '../sheet';
import {
  assignColumn,
  checkImportRow,
  columnsInOrder,
  findHeader,
  importRows,
  otherCurrencies,
  type CheckedRow,
  type ImportCells,
  type ImportColumns,
} from '../lineImport';
import { MAX_SPREADSHEET_BYTES, SPREADSHEET_TYPES, readSpreadsheet, type SpreadsheetSheet } from '../readSpreadsheet';

interface ImportLinesModalProps {
  /** A pasted table; empty to start from a file. */
  initialGrid: string[][];
  /** Column the table was pasted into, for tables without titles. */
  startCol: number;
  currency: string;
  priorities: IRequisitionPriority[];
  /** Lines this requisition can still take. */
  room: number;
  onClose: () => void;
  onImport: (lines: NewLine[]) => void;
}

interface Mapping {
  columns: ImportColumns;
  headerRow: number | null;
}

interface PreviewRow {
  /** Row number in the spreadsheet. */
  id: number;
  cells: ImportCells;
  /** As read from the spreadsheet: these cells stay editable while they are being fixed. */
  found: CheckedRow;
  now: CheckedRow;
}

const mappingOf = (grid: string[][], startCol = 0): Mapping => {
  const header = findHeader(grid);
  return header ? { columns: header.columns, headerRow: header.row } : { columns: columnsInOrder(grid, startCol), headerRow: null };
};

const hasErrors = (row: CheckedRow) => Object.keys(row.errors).length > 0;

/** Title of a spreadsheet column: its own title, or its letter. */
const columnName = (grid: string[][], headerRow: number | null, index: number) =>
  (headerRow === null ? '' : grid[headerRow]?.[index]?.trim()) || `Column ${index < 26 ? String.fromCharCode(65 + index) : index + 1}`;

/**
 * Lines from a spreadsheet: match the columns, fix what cannot be read, then add them. Every row is accounted for;
 * nothing is saved before the person confirms.
 */
export const ImportLinesModal: React.FC<ImportLinesModalProps> = ({
  initialGrid,
  startCol,
  currency,
  priorities,
  room,
  onClose,
  onImport,
}) => {
  const [sheets, setSheets] = useState<SpreadsheetSheet[]>(() => (initialGrid.length ? [{ name: 'Pasted table', grid: initialGrid }] : []));
  const [sheetIndex, setSheetIndex] = useState(0);
  const [mapping, setMapping] = useState<Mapping>(() => mappingOf(initialGrid, startCol));
  const [fixes, setFixes] = useState<Record<number, ImportCells>>({});
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [reading, setReading] = useState(false);
  const grid = useMemo(() => sheets[sheetIndex]?.grid ?? [], [sheets, sheetIndex]);

  const open = (next: SpreadsheetSheet[], index = 0, col = 0) => {
    setSheets(next);
    setSheetIndex(index);
    setMapping(mappingOf(next[index].grid, col));
    setFixes({});
    setOnlyProblems(false);
  };

  const readFile = async (file: File) => {
    if (!/\.(xlsx|csv)$/i.test(file.name)) {
      notify.warning('This file type cannot be read', { description: 'Choose an Excel (.xlsx) or CSV file.' });
      return;
    }
    if (file.size > MAX_SPREADSHEET_BYTES) {
      notify.warning('The file is too large', { description: 'Choose a file of at most 10 MB.' });
      return;
    }
    setReading(true);
    try {
      const next = await readSpreadsheet(file);
      if (next.length === 0) notify.warning('The file has no filled cells');
      else open(next);
    } catch {
      notify.error('Unable to read the file', { description: 'It may be damaged or password-protected. Save it again as .xlsx, or copy the table and paste it.' });
    } finally {
      setReading(false);
    }
  };

  const rows = useMemo(
    () =>
      importRows(grid, mapping.columns, mapping.headerRow).map((row) => ({
        id: row.row,
        cells: row.cells,
        found: checkImportRow(row.cells, priorities),
      })),
    [grid, mapping, priorities],
  );
  const checked: PreviewRow[] = rows.map((row) => {
    const cells = { ...row.cells, ...fixes[row.id] };
    return { ...row, cells, now: fixes[row.id] ? checkImportRow(cells, priorities) : row.found };
  });
  const problemRows = checked.filter((row) => hasErrors(row.found));
  const ready = checked.filter((row) => !hasErrors(row.now));
  const left = checked.length - ready.length;
  const hasItem = mapping.columns.includes('description');
  const tooMany = ready.length > room;
  const foreign = mapping.headerRow === null ? [] : otherCurrencies(grid, { row: mapping.headerRow, columns: mapping.columns }, currency);
  const fields = SHEET_COLUMNS.filter((column) => mapping.columns.includes(column.field) || column.field === 'description');
  const usedColumns = mapping.columns.map((_, index) => index).filter((index) => grid.some((cells) => cells[index]?.trim()));

  const columns: ColumnsType<PreviewRow> = [
    { title: 'Row', key: 'row', width: 56, render: (_, row) => <span className={styles.rowNo}>{row.id}</span> },
    ...fields.map((column) => ({
      title: column.field === 'unit_price' ? `${column.label} (${currency})` : column.label,
      key: column.field,
      width: column.width,
      render: (_: unknown, row: PreviewRow) => {
        const { field } = column;
        if (row.found.errors[field]) {
          const error = row.now.errors[field];
          const change = (text: string) => setFixes((previous) => ({ ...previous, [row.id]: { ...previous[row.id], [field]: text } }));
          const label = `${column.label}, row ${row.id}`;
          return (
            <div className={styles.fix}>
              {column.kind === 'priority' ? (
                <Select
                  size="small"
                  allowClear
                  aria-label={label}
                  status={error ? 'error' : undefined}
                  placeholder={row.cells[field] || 'Priority'}
                  value={error ? undefined : row.cells[field] || undefined}
                  options={priorities.map((priority) => ({ label: priority.name, value: priority.name }))}
                  onChange={(value) => change((value as string | undefined) ?? '')}
                />
              ) : (
                <Input
                  size="small"
                  aria-label={label}
                  aria-invalid={Boolean(error)}
                  status={error ? 'error' : undefined}
                  value={row.cells[field] ?? ''}
                  onChange={(event) => change(event.target.value)}
                />
              )}
              {error && <small>{error}</small>}
            </div>
          );
        }
        const value = row.now.line[field] ?? null;
        const text = field === 'unit_price' && !Number(value) ? '' : displayValue(field, value, priorities, currency);
        return text ? <span className={styles.cell}>{text}</span> : <span className={styles.default}>{field === 'unit_price' ? 'To be quoted' : '—'}</span>;
      },
    })),
  ];

  const started = sheets.length > 0;

  return (
    <Modal
      open
      title="Import line items"
      width={started ? 'min(1120px, 100vw)' : 640}
      onCancel={onClose}
      styles={{ body: { maxHeight: 'min(76vh, 860px)', overflowY: 'auto' } }}
      footer={
        <div className={styles.footer}>
          {started && (
            <span className={styles.summary} aria-live="polite">
              {countLabel(ready.length, 'line')} ready{left > 0 && ` · ${countLabel(left, 'row')} left out until fixed`}
            </span>
          )}
          {started && <Button onClick={() => { setSheets([]); setFixes({}); }}>Choose another file</Button>}
          <Button onClick={onClose}>Cancel</Button>
          {started && (
            <Button type="primary" disabled={!hasItem || ready.length === 0 || tooMany} onClick={() => onImport(ready.map((row) => row.now.line))}>
              Add {countLabel(ready.length, 'line')}
            </Button>
          )}
        </div>
      }
    >
      {!started ? (
        <div className={styles.start}>
          <Upload.Dragger
            accept={SPREADSHEET_TYPES}
            multiple={false}
            showUploadList={false}
            disabled={reading}
            beforeUpload={(file: UploadFile & File) => {
              void readFile(file);
              return Upload.LIST_IGNORE;
            }}
          >
            <p className="lm-ui-upload-drag-icon"><InboxOutlined /></p>
            <p className="lm-ui-upload-text">{reading ? 'Reading the file…' : 'Click or drop an Excel or CSV file here'}</p>
            <p className="lm-ui-upload-hint">The file is read in your browser. You check the lines before they are added.</p>
          </Upload.Dragger>
          <p className={styles.or}>or copy the table in Excel and paste it here</p>
          <Input.TextArea
            rows={3}
            aria-label="Paste a table"
            placeholder="Paste with Ctrl+V"
            value=""
            onChange={() => undefined}
            onPaste={(event) => {
              event.preventDefault();
              const pasted = parseTsv(event.clipboardData.getData('text/plain'));
              if (pasted.some((cells) => cells.some((text) => text.trim()))) open([{ name: 'Pasted table', grid: pasted }]);
            }}
          />
          <p className={styles.hint}>
            Columns are recognised by their titles: {SHEET_COLUMNS.map((column) => column.label.toLowerCase()).join(', ')}. Only the item is
            needed. An Excel export of another requisition works too.
          </p>
        </div>
      ) : (
        <div className={styles.check}>
          <div className={styles.bar}>
            {sheets.length > 1 ? (
              <Select
                aria-label="Worksheet"
                value={sheetIndex}
                style={{ minWidth: 200 }}
                options={sheets.map((sheet, index) => ({ label: `Worksheet: ${sheet.name}`, value: index }))}
                onChange={(index) => open(sheets, Number(index))}
              />
            ) : (
              <h3 className={styles.title}>Match the columns</h3>
            )}
            <Checkbox
              checked={mapping.headerRow !== null}
              onChange={(event) => {
                setFixes({});
                setMapping((previous) => ({ ...previous, headerRow: event.target.checked ? (findHeader(grid)?.row ?? 0) : null }));
              }}
            >
              {mapping.headerRow === null || mapping.headerRow === 0 ? 'The first row holds the titles' : `Row ${mapping.headerRow + 1} holds the titles`}
            </Checkbox>
          </div>
          <div className={styles.columns}>
            {usedColumns.map((index) => (
              <label key={index} className={styles.column}>
                <span title={columnName(grid, mapping.headerRow, index)}>{columnName(grid, mapping.headerRow, index)}</span>
                <Select
                  size="small"
                  aria-label={`What ${columnName(grid, mapping.headerRow, index)} holds`}
                  value={mapping.columns[index] ?? 'skip'}
                  options={[{ label: 'Leave out', value: 'skip' }, ...SHEET_COLUMNS.map((column) => ({ label: column.label, value: column.field }))]}
                  onChange={(value) => {
                    setFixes({});
                    setMapping((previous) => ({ ...previous, columns: assignColumn(previous.columns, index, value === 'skip' ? null : (value as SheetField)) }));
                  }}
                />
              </label>
            ))}
          </div>
          {!hasItem && <InlineAlert variant="warning" compact title="Choose the column that holds the item name." />}
          {foreign.length > 0 && (
            <InlineAlert
              variant="warning"
              compact
              title={`Some prices are in ${foreign.join(', ')}; this requisition is in ${currency}.`}
              description="Prices are taken as they are, not converted. Leave the price column out, or correct the prices first."
            />
          )}
          {tooMany && (
            <InlineAlert
              variant="error"
              compact
              title={`Only ${countLabel(room, 'more line')} fit${room === 1 ? 's' : ''} in this requisition.`}
              description={`A requisition holds at most ${MAX_REQUISITION_LINES} lines. Split the file and put the rest in another requisition.`}
            />
          )}
          {hasItem && problemRows.length > 0 && (
            <InlineAlert
              variant={left > 0 ? 'warning' : 'success'}
              compact
              title={left > 0 ? `${countLabel(left, 'row')} cannot be read yet. Fix the marked cells below, or add the others without ${left === 1 ? 'it' : 'them'}.` : 'Every row can be read now.'}
              action={
                <Checkbox checked={onlyProblems} onChange={(event) => setOnlyProblems(event.target.checked)}>
                  Only rows with problems
                </Checkbox>
              }
            />
          )}
          <Table<PreviewRow>
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={onlyProblems ? problemRows : checked}
            columns={columns}
            scroll={{ x: fields.reduce((sum, column) => sum + column.width, 56), y: 360 }}
            locale={{ emptyText: `No rows below the titles. Check ${columnOf('description').label.toLowerCase()} and the title row.` }}
          />
        </div>
      )}
    </Modal>
  );
};
