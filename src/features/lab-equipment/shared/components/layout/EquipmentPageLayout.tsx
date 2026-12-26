import { useMemo, useState, type Key, type ReactNode } from 'react';
import { Button, Card, Checkbox, Col, Dropdown, Grid, Popover, Row, Tag, Tooltip } from '@/components/ui/controls';
import { phoneColumns } from '@/components/tables/phoneColumns';
import { Table } from '@/components/tables/Table';
import { ClearOutlined, CloseOutlined, DownOutlined, EyeOutlined, PlusOutlined, ReloadOutlined, SettingOutlined } from '@/shared/icons';
import { ExpandTableButton } from '@/components/tables/ExpandTableButton';
import type { ColumnsType } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { TooltipButton } from '@/components/layout/TooltipButton';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import ChangeLogModal from '../modals/ChangeLogModal';
import EquipmentDetailsModal from '../modals/EquipmentDetailsModal';
import SpaceStatusHistoryModal, { type SpaceStatusHistoryRecord } from '@/features/spaces/shared/SpaceStatusHistoryModal';
import type { IChangeLog } from '../../types/equipment.types';
import { getVisibleInventoryColumns, REQUIRED_INVENTORY_COLUMN_KEYS } from '../../utils/inventoryColumns';
import styles from './EquipmentTable.module.css';
import professional from './InventoryPresentation.module.css';
import { Card as UiCard } from '@/components/ui/card';

export interface EquipmentPageLayoutProps<T extends { id: number | string }> {
  /** Page title (e.g. "Computer", "Monitor") */
  title: string;
  /** Equipment type for details modal and headings (e.g. "computer", "monitor") */
  equipmentType: string;
  /** Table columns */
  columns: ColumnsType<T>;
  /** Table data rows */
  rows: T[];
  /** Total records from API */
  totalRecords: number;
  /** Loading state */
  loading: boolean;
  /** The list query's error. Shown instead of the empty state, so an outage never reads as "none registered". */
  loadError: unknown;
  /** Refetch function */
  onRefetch: () => void;
  /** Current page */
  page: number;
  /** Page size */
  pageSize: number;
  /** Locally paginate a complete result set instead of requesting server pages. */
  clientPagination?: boolean;
  /** Page change handler */
  onPageChange: (page: number, pageSize: number) => void;
  /** Search value */
  search: string;
  /** Search change handler */
  onSearchChange: (value: string) => void;
  /** Filter state */
  filters: Record<string, Key[] | null>;
  /** Filter change handler */
  onFiltersChange: (filters: Record<string, Key[] | null>) => void;
  /** Show "New" button? Controlled by permissions */
  showCreate?: boolean;
  /** Create button label (e.g. "New Computer") */
  createLabel?: string;
  /** Create button handler */
  onCreate?: () => void;
  /** History modal data */
  historyData?: unknown[];
  historyLoading?: boolean;
  historyId?: number | string | null;
  historyOpen?: boolean;
  onHistoryClose?: () => void;
  historyTitle?: string;
  historyPage?: number;
  historyPageSize?: number;
  historyTotal?: number;
  onHistoryPageChange?: (page: number, pageSize: number) => void;
  /** Table scroll.x */
  scrollX?: number;
  /** Extra controls to render after the buttons */
  extraControls?: ReactNode;
  /** Search placeholder */
  searchPlaceholder?: string;
  /** Summary component to render above the inventory table */
  customSummary?: ReactNode;
  /** Lookup labels for reference IDs shown in the details drawer */
  detailValueLabels?: Record<string, Record<string, string>>;
  defaultVisibleColumnKeys?: string[];
  /** Singular noun for the record count, e.g. "license"; defaults from spaceKind, else "device". */
  itemNoun?: string;
  onEditRecord?: (id: number) => void;
  /** Opt-in presentation for the unified equipment inventory. */
  professionalTable?: boolean;
  /** Category description displayed with the professional inventory heading. */
  description?: string;
  /** Labels and default columns for room, station, and bench inventories. */
  spaceKind?: 'room' | 'station' | 'bench';
}

export default function EquipmentPageLayout<T extends { id: number | string }>({
  title,
  equipmentType,
  columns,
  rows,
  totalRecords,
  loading,
  loadError,
  onRefetch,
  page,
  pageSize,
  clientPagination = false,
  onPageChange,
  search,
  onSearchChange,
  filters,
  onFiltersChange,
  showCreate,
  createLabel,
  onCreate,
  historyData,
  historyLoading,
  historyId,
  historyOpen,
  onHistoryClose,
  historyTitle,
  historyPage,
  historyPageSize,
  historyTotal,
  onHistoryPageChange,
  scrollX = 2000,
  extraControls,
  searchPlaceholder = 'Search by SKU, name, serial number, etc.',
  customSummary,
  detailValueLabels,
  defaultVisibleColumnKeys,
  itemNoun,
  onEditRecord,
  professionalTable = false,
  description,
  spaceKind,
}: EquipmentPageLayoutProps<T>) {
  const [selectedRecord, setSelectedRecord] = useState<T | null>(null);
  const [visibleKeys, setVisibleKeys] = useState<string[] | undefined>(undefined);
  const inventoryDefaultKeys = spaceKind === 'room'
    ? ['id', 'sku', 'name', 'image', 'status', 'availability', 'last_audit', 'location', 'country', 'city', 'building', 'capacity', 'primary_owner', 'department', 'group_id', 'actions']
    : spaceKind === 'station'
      ? ['id', 'sku', 'name', 'image', 'status', 'availability', 'last_audit', 'room', 'type', 'bench_capacity', 'available_power_w', 'owner', 'department', 'group_id', 'actions']
      : spaceKind === 'bench'
        ? ['id', 'sku', 'name', 'image', 'status', 'availability', 'last_audit', 'location', 'bench_group', 'type', 'equipment_count', 'department', 'group_id', 'actions']
        : professionalTable ? ['id', 'sku', 'name', 'image', 'status', 'calibration', 'last_audit', 'placement', 'owner', 'kind', 'type', 'manufacturer', 'product_model', 'actions'] : undefined;
  const enabledKeys = visibleKeys ?? defaultVisibleColumnKeys ?? inventoryDefaultKeys;
  const fixedColumnKeys = REQUIRED_INVENTORY_COLUMN_KEYS;
  const { xs } = Grid.useBreakpoint();
  const desktopColumns = useMemo(() => getVisibleInventoryColumns(columns, enabledKeys, filters)
    .map((column) => column.key === 'name' && !spaceKind ? {
      ...column,
      render: (value: unknown, record: T, index: number) => (
        <span className={professionalTable ? professional.nameCell : undefined} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {!professionalTable && <Tooltip title="View equipment details">
            <Button type="text" size="small" aria-label="View equipment details" icon={<EyeOutlined />} onClick={(event) => {
              event.stopPropagation();
              setSelectedRecord(record);
            }} />
          </Tooltip>}
          {professionalTable ? (
            <button type="button" className={professional.nameLink} aria-label={`Open details for ${String(value ?? record.id)}`} onClick={(event) => {
              event.stopPropagation();
              setSelectedRecord(record);
            }}>
              {column.render ? column.render(value, record, index) as ReactNode : String(value ?? '—')}
            </button>
          ) : (
          <span style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden' }}>
            {column.render ? column.render(value, record, index) as ReactNode : String(value ?? '—')}
          </span>
          )}
        </span>
      ),
    } : column), [columns, enabledKeys, filters, professionalTable, spaceKind]);
  // The spreadsheet view shows every column, not just the ones picked in View options.
  const sheetColumns = useMemo(() => getVisibleInventoryColumns(columns, undefined, filters), [columns, filters]);
  const displayedColumns = useMemo(
    () => xs && professionalTable ? phoneColumns(desktopColumns) : desktopColumns,
    [desktopColumns, xs, professionalTable],
  );
  const visibleWidth = defaultVisibleColumnKeys || professionalTable
    ? displayedColumns.reduce((total, column) => total + (typeof column.width === 'number' ? column.width : 160), 0)
    : scrollX;
  const activeFilterCount = Object.values(filters).filter((values) => values?.length).length;
  const selectableColumns = columns.filter((column) => !fixedColumnKeys.includes(String(column.key)));
  const selectedColumnCount = selectableColumns.filter((column) => !enabledKeys || enabledKeys.includes(String(column.key)) || filters[String(column.key)]?.length).length;
  const itemLabel = itemNoun ?? (spaceKind === 'room' ? 'room' : spaceKind === 'station' ? 'station' : spaceKind === 'bench' ? 'bench' : 'device');
  const itemPlural = /(s|x|ch|sh)$/.test(itemLabel) ? `${itemLabel}es` : `${itemLabel}s`;

  const readPath = (record: Record<string, unknown>, path: string): unknown =>
    path.split('.').reduce<unknown>((acc, key) => (
      acc && typeof acc === 'object' && !Array.isArray(acc)
        ? (acc as Record<string, unknown>)[key]
        : undefined
    ), record);

  const pickStringPath = (record: Record<string, unknown>, paths: string[]): string | undefined => {
    for (const path of paths) {
      const raw = readPath(record, path);
      if (typeof raw === 'string' && raw.trim()) return raw.trim();
    }
    return undefined;
  };

  const inferredHistoryTitle = (() => {
    if (historyTitle) return historyTitle;
    if (historyId == null) return `${title} change history`;
    const matched = rows.find((row) => String(row.id) === String(historyId));
    if (!matched) return `${title} change history`;

    const record = matched as unknown as Record<string, unknown>;
    const sku = pickStringPath(record, ['sku', 'lab.sku']);
    const name = pickStringPath(record, [
      'name',
      'lab_name',
      'computer_name',
      'accessory_name',
      'monitor_name',
      'network_interface_name',
      'powersupply_name',
      'debug_hardware_name',
      'rack_name',
      'room_name',
      'license_name',
    ]);

    if (sku && name) return `${sku} | ${name}`;
    return sku ?? name ?? `${title} #${historyId}`;
  })();

  const handleClearAll = () => {
    if (Object.keys(filters).length === 0 && !search) return;
    onSearchChange('');
    onFiltersChange({});
    onPageChange(1, pageSize);
  };

  const Surface = professionalTable ? UiCard : Card;

  return (
    <div className={professionalTable ? professional.page : undefined} style={{ display: 'flex', flexDirection: 'column', gap: professionalTable ? 18 : 8 }}>
      <PageHeader
        title={title}
        description={description}
        controls={professionalTable ? (
          <>
            <Tooltip title="Refresh inventory">
              <Button icon={<ReloadOutlined />} aria-label={`Refresh ${spaceKind ? `${spaceKind}s` : 'equipment'}`} onClick={onRefetch} />
            </Tooltip>
            {showCreate && onCreate && <Button type="primary" icon={<PlusOutlined aria-hidden />} onClick={onCreate}>{createLabel ?? `New ${title.toLowerCase()}`}</Button>}
          </>
        ) : undefined}
      />

      {customSummary && (
        <div className={professionalTable ? professional.summary : undefined}>
          {customSummary}
        </div>
      )}

      <Surface className={professionalTable ? `${professional.inventory} tw:overflow-clip` : styles.tableCard}>
        {professionalTable && <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:border-0 tw:border-b tw:border-solid tw:border-border tw:px-5 tw:py-4">
          <div className="tw:min-w-0 tw:flex-[1_1_320px] tw:max-w-xl">
            <FullTextSearch value={search} placeholder={searchPlaceholder} onSearch={(value) => {
              onSearchChange(value);
              onPageChange(1, pageSize);
            }} />
          </div>
          <div className="tw:ml-auto tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            {activeFilterCount > 0 && <Tag>{activeFilterCount} active {activeFilterCount === 1 ? 'filter' : 'filters'}</Tag>}
            {(activeFilterCount > 0 || search) && <Button type="text" icon={<CloseOutlined />} onClick={handleClearAll} aria-label="Clear search and filters">Clear filters</Button>}
            <Popover
              trigger="click"
              placement="bottomRight"
              arrow={false}
              content={(
                <div className={professional.columnMenu} role="group" aria-label="Visible columns">
                  <strong className={professional.menuTitle}>Visible columns</strong>
                  <div style={{ padding: '4px 4px 10px', borderBottom: '1px solid var(--lm-border)', marginBottom: 6 }}>
                    <Checkbox checked={selectedColumnCount === selectableColumns.length} indeterminate={selectedColumnCount > 0 && selectedColumnCount < selectableColumns.length} onChange={(event) => {
                      setVisibleKeys(event.target.checked ? columns.map((column) => String(column.key)) : columns.filter((column) => fixedColumnKeys.includes(String(column.key)) || filters[String(column.key)]?.length).map((column) => String(column.key)));
                    }}>Select all</Checkbox>
                  </div>
                  <div style={{ maxHeight: 288, overflowY: 'auto' }}>
                    {selectableColumns.map((column) => (
                      <div key={String(column.key)} style={{ padding: 4 }}>
                        <Checkbox disabled={Boolean(filters[String(column.key)]?.length)} checked={Boolean(filters[String(column.key)]?.length) || !enabledKeys || enabledKeys.includes(String(column.key))} onChange={(event) => {
                          const current = enabledKeys ?? columns.map((item) => String(item.key));
                          setVisibleKeys(event.target.checked ? [...current, String(column.key)] : current.filter((key) => key !== String(column.key)));
                        }}>{typeof column.title === 'string' ? column.title : String(column.key)}</Checkbox>
                      </div>
                    ))}
                  </div>
                  <Button type="link" size="small" onClick={() => setVisibleKeys(undefined)}>Restore default columns</Button>
                </div>
              )}
            >
              <Button icon={<SettingOutlined />} aria-label="Choose visible columns">View options <DownOutlined /></Button>
            </Popover>
            <ExpandTableButton<T>
              title={title}
              columns={sheetColumns}
              rows={clientPagination ? rows.slice((page - 1) * pageSize, page * pageSize) : rows}
              rowKey={(record) => record.id}
              loading={loading}
              pagination={{ page, pageSize, total: totalRecords, onChange: onPageChange, pageSizeOptions: [10, 25, 50, 100] }}
              itemLabel={itemLabel}
              itemPlural={itemPlural}
            />
            {extraControls}
          </div>
        </div>}
        {!professionalTable && <>
        <Row
          className={styles.toolbar}
          justify="space-between"
        >
          <Col flex="auto" className={professionalTable ? professional.searchColumn : undefined}>
            <FullTextSearch
              className={styles.search}
              value={search}
              onSearch={(value) => {
                onSearchChange(value);
                onPageChange(1, pageSize);
              }}
              placeholder={searchPlaceholder}
            />
          </Col>
          <Col className={styles.actions}>
            {activeFilterCount > 0 && <Tag className={professional.activeFilters}>{activeFilterCount} active {activeFilterCount === 1 ? 'filter' : 'filters'}</Tag>}
            {(defaultVisibleColumnKeys || professionalTable) && (
              <Dropdown trigger={['click']} popupRender={() => (
                <div className={professionalTable ? professional.columnMenu : undefined} style={{ padding: 12, background: 'var(--lm-surface-raised)', boxShadow: 'var(--lm-shadow-md)', border: '1px solid var(--lm-border)', borderRadius: 8, maxHeight: 400, overflowY: 'auto', minWidth: 220 }}>
                  {professionalTable && <strong className={professional.menuTitle}>Visible columns</strong>}
                  <div style={{ padding: '4px 4px 10px', borderBottom: '1px solid var(--lm-border)', marginBottom: 6 }}>
                    <Checkbox checked={selectedColumnCount === selectableColumns.length} indeterminate={selectedColumnCount > 0 && selectedColumnCount < selectableColumns.length} onChange={(event) => {
                      setVisibleKeys(event.target.checked ? columns.map((column) => String(column.key)) : columns.filter((column) => fixedColumnKeys.includes(String(column.key)) || filters[String(column.key)]?.length).map((column) => String(column.key)));
                    }}>Select all</Checkbox>
                  </div>
                  {columns.filter((column) => !fixedColumnKeys.includes(String(column.key))).map((column) => (
                    <div key={String(column.key)} style={{ padding: 4 }}>
                      <Checkbox disabled={Boolean(filters[String(column.key)]?.length)} checked={Boolean(filters[String(column.key)]?.length) || !enabledKeys || enabledKeys.includes(String(column.key))} onChange={(event) => {
                        const current = enabledKeys ?? columns.map((item) => String(item.key));
                        setVisibleKeys(event.target.checked ? [...current, String(column.key)] : current.filter((key) => key !== String(column.key)));
                      }}>{typeof column.title === 'string' ? column.title : String(column.key)}</Checkbox>
                    </div>
                  ))}
                  <Button size="small" type="link" onClick={() => setVisibleKeys(undefined)}>Restore default columns</Button>
                </div>
              )}>
                <Button aria-label={professionalTable ? 'Choose visible columns' : 'Columns'} icon={<SettingOutlined />}>{professionalTable ? 'View options' : 'Columns'}</Button>
              </Dropdown>
            )}
            {(!professionalTable || activeFilterCount > 0 || search) && <TooltipButton responsive tooltip="Clear search and filters" icon={<ClearOutlined />} onClick={handleClearAll}>
              Clear filters
            </TooltipButton>}
            <TooltipButton responsive tooltip={`Reload ${itemPlural}`} icon={<ReloadOutlined />} onClick={onRefetch}>
              Refresh
            </TooltipButton>
            {professionalTable && showCreate && onCreate && (
              <Button type="primary" icon={<PlusOutlined aria-hidden />} onClick={onCreate} className={professional.createButton}>
                {createLabel ?? `New ${title.toLowerCase()}`}
              </Button>
            )}
            {!professionalTable && showCreate && onCreate && (
              <TooltipButton
                responsive
                tooltip={`Add a new ${itemLabel}`}
                type="primary"
                icon={<PlusOutlined aria-hidden />}
                onClick={onCreate}
              >
                {createLabel ?? `New ${title.toLowerCase()}`}
              </TooltipButton>
            )}
            {extraControls}
          </Col>
        </Row>
        </>}

        {professionalTable && search && (
          <div className={professional.searchContext}>
            Search results for <Tag closable onClose={() => { onSearchChange(''); onPageChange(1, pageSize); }}>{search}</Tag>
          </div>
        )}
        {Boolean(loadError) && !loading && rows.length > 0 && <StaleDataAlert what={itemPlural} onRetry={onRefetch} />}
        <Table<T>
          className={`${styles.table} ${professionalTable ? professional.grid : ''}`}
          columns={displayedColumns}
          dataSource={clientPagination ? rows.slice((page - 1) * pageSize, page * pageSize) : rows}
          rowKey="id"
          loading={false}
          tableLayout="fixed"
          sticky={professionalTable ? undefined : { offsetHeader: 60 }}
          scroll={{ x: visibleWidth, ...(professionalTable ? {} : { y: 'calc(100vh - 360px)' }) }}
          locale={{ emptyText: loading ? <TableSkeleton columns={7} label={`Loading ${itemPlural}`} /> : loadError ? (
            <LoadError
              what={itemPlural}
              error={loadError}
              onRetry={onRefetch}
              // Rows removed meanwhile can leave the reader past the last page, which the server answers with 404.
              action={page > 1 && (loadError as { status?: unknown }).status === 404 ? <Button onClick={() => onPageChange(1, pageSize)}>Go to the first page</Button> : undefined}
            />
          ) : (
            search || activeFilterCount ? (
              <TableEmpty
                title={`No matching ${itemPlural}`}
                description="Try a different search or clear the active filters."
                action={<Button onClick={handleClearAll}>Clear search and filters</Button>}
              />
            ) : (
              <TableEmpty
                title={`No ${itemPlural} registered`}
                description={`${title} will appear here once added.`}
                action={showCreate && onCreate ? <Button type="primary" icon={<PlusOutlined aria-hidden />} onClick={onCreate}>{createLabel ?? `New ${title.toLowerCase()}`}</Button> : undefined}
              />
            )
          ) }}
          rowClassName={(_, index) => (index % 2 === 1 ? 'stripedRow' : '')}
          onRow={(record) => ({
            onClick: (event) => {
              const target = event.target as HTMLElement;
              if (target.closest('button, a, input, textarea, select, [role="button"], .lm-ui-select, .rc-picker')) return;
              const row = event.currentTarget as HTMLElement;
              if (row.querySelector('input, textarea, select, .lm-ui-select, .rc-picker, .lm-ui-upload')) return;
              setSelectedRecord(record);
            },
            className: styles.clickableRow,
          })}
          onChange={(pagination, tableFilters, _sorter, extra) => {
            if (extra.action === 'filter') {
              onFiltersChange(tableFilters as Record<string, Key[] | null>);
              return;
            }

            onPageChange(pagination.current ?? 1, pagination.pageSize ?? pageSize);
          }}
          pagination={{
            total: totalRecords,
            current: page,
            pageSize,
            pageSizeOptions: [5, 10, 25, 50],
            showSizeChanger: true,
            showQuickJumper: {
            },
            showTotal: (total, range) => {
              if (!total) return 'No data';
              return `${range[0]}–${range[1]} of ${total.toLocaleString()} ${total === 1 ? itemLabel : itemPlural}`;
            },
          }}
        />
      </Surface>

      <EquipmentDetailsModal
        open={selectedRecord !== null}
        equipmentType={equipmentType}
        record={(rows.find((row) => row.id === selectedRecord?.id) ?? selectedRecord) as (Record<string, unknown> & { id: number | string }) | null}
        detailValueLabels={detailValueLabels}
        onClose={() => setSelectedRecord(null)}
        onEdit={onEditRecord && selectedRecord ? () => {
          onEditRecord(Number(selectedRecord.id));
          setSelectedRecord(null);
        } : undefined}
      />

      {onHistoryClose && spaceKind && historyPage !== undefined && historyPageSize !== undefined && onHistoryPageChange ? (
        <SpaceStatusHistoryModal
          open={!!historyOpen}
          onClose={onHistoryClose}
          title={inferredHistoryTitle}
          data={(historyData ?? []) as SpaceStatusHistoryRecord[]}
          loading={!!historyLoading}
          page={historyPage}
          pageSize={historyPageSize}
          total={historyTotal ?? 0}
          onPageChange={onHistoryPageChange}
        />
      ) : onHistoryClose && (
        <ChangeLogModal
          open={!!historyOpen}
          onClose={onHistoryClose}
          data={(historyData ?? []) as IChangeLog[]}
          loading={!!historyLoading}
          title={inferredHistoryTitle}
        />
      )}
    </div>
  );
}
