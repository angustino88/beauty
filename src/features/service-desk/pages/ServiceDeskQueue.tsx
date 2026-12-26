import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { TablePaginationConfig } from '@/components/ui/controls';
import type { SorterResult } from '@/components/ui/controls';
import { Button, Card, DatePicker, Grid, Segmented, Select, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { ExpandTableButton } from '@/components/tables/ExpandTableButton';
import dayjs, { type Dayjs } from 'dayjs';
import {
  AlertOutlined,
  BarChartOutlined,
  ClearOutlined,
  ClockCircleOutlined,
  ExportOutlined,
  InboxOutlined,
  MessageOutlined,
  PlusOutlined,
  ReloadOutlined,
  StarOutlined,
  TeamOutlined,
  UserSwitchOutlined,
} from '@/shared/icons';
import { PageHeader } from '@/components/layout/PageHeader';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import { TooltipButton } from '@/components/layout/TooltipButton';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { useCan } from '@/features/auth/hooks/useCan';
import { useServiceDeskTicketsStatsRetrieveQuery } from '@/shared/api/generated/api';
import { getApiErrorMessage, InlineAlert, notify } from '@/shared/notifications';
import tableStyles from '@/components/tables/AppTable.module.css';
import {
  fetchServiceDeskTicketsForExport,
  useGetServiceDeskCategoriesQuery,
  useGetServiceDeskPrioritiesQuery,
  useGetServiceDeskTicketsQuery,
} from '../api';
import { CreateServiceDeskTicketModal } from '../components/CreateServiceDeskTicketModal';
import { QueueBulkBar, type SelectedTicket } from '../components/QueueBulkBar';
import { SavedViews } from '../components/SavedViews';
import FeedbackModal from '../components/FeedbackModal';
import {
  buildServiceDeskTicketColumns,
  SORTABLE_COLUMNS,
  type QueueSort,
  type SortField,
} from '../components/ServiceDeskQueue.columns';
import { TicketTypeOptionLabel } from '../components/TicketBadges';
import styles from '../components/ServiceDeskTickets.module.css';
import {
  buildQueueQueryParams,
  countActiveQueueFilters,
  parseQueueFilters,
  type OwnershipScope,
} from '../queueFilters';
import { TICKET_TYPE_OPTIONS } from '../ticketPresentation';
import type { ServiceDeskTicket } from '../types';
import { exportServiceDeskQueueExcel } from '../utils/export';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';

const lifecycleOptions = [
  { label: 'All tickets', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'In progress', value: 'active' },
  { label: 'Waiting', value: 'waiting' },
  { label: 'Resolved & closed', value: 'done' },
];

// Functions, so the ranges are computed when picked rather than when the page loaded.
const CREATED_PRESETS: { label: string; value: () => [Dayjs, Dayjs] }[] = [
  { label: 'Today', value: () => [dayjs().startOf('day'), dayjs().endOf('day')] },
  { label: 'Last 7 days', value: () => [dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')] },
  { label: 'Last 30 days', value: () => [dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')] },
  { label: 'This month', value: () => [dayjs().startOf('month'), dayjs().endOf('day')] },
];

const SORT_FIELDS = new Set<string>(Object.values(SORTABLE_COLUMNS));

/** The `sort` query value (`created_at` or `-created_at`), or undefined when it is not a sortable column. */
function parseSort(value: string | null): QueueSort | undefined {
  if (!value) return undefined;
  const field = value.replace(/^-/, '');
  if (!SORT_FIELDS.has(field)) return undefined;
  return { field: field as SortField, order: value.startsWith('-') ? 'descend' : 'ascend' };
}

export default function ServiceDeskTickets() {
  const navigate = useNavigate();
  const compact = !Grid.useBreakpoint().md;
  const { id: currentUserId } = useAuthState();
  const can = useCan();
  const canManage = can('service_desk.handle') || can('service_desk.administer');

  const [params, setParams] = useSearchParams();
  const { search: queueSearch } = useLocation();
  const [exportLoading, setExportLoading] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);

  const [selected, setSelected] = useState<SelectedTicket[]>([]);

  const parsedFilters = useMemo(() => parseQueueFilters(params), [params]);
  const {
    page,
    pageSize,
    searchInput,
    systemStateFilter,
    ticketTypeFilter,
    priorityIdFilter,
    categoryIdFilter,
    createdFrom,
    createdTo,
    overdueOnly,
    ownershipScope,
  } = parsedFilters;
  // `sort=-created_at` style, as the API's `ordering`; none means the server default (priority, then oldest).
  const sort = parseSort(params.get('sort'));

  function updateQueue(changes: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params);
    next.delete('page');
    if ('type' in changes) {
      next.delete('request_type');
    }
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    setSelected([]);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  const { data: categoriesData } = useGetServiceDeskCategoriesQuery({});
  const { data: prioritiesData } = useGetServiceDeskPrioritiesQuery({});
  const { data: statsData, refetch: refetchStats } = useServiceDeskTicketsStatsRetrieveQuery(
    {},
    { skip: !canManage },
  );

  const ordering = sort ? `${sort.order === 'descend' ? '-' : ''}${sort.field}` : undefined;
  const queryParams = useMemo(
    () => buildQueueQueryParams(parsedFilters, { ordering, currentUserId }),
    [parsedFilters, ordering, currentUserId],
  );

  const { data, isError, isFetching, refetch } = useGetServiceDeskTicketsQuery(queryParams);

  const rows = data?.tickets ?? [];
  const total = data?.total ?? data?.count ?? 0;
  const stats = statsData?.data;
  const columns = useMemo(() => buildServiceDeskTicketColumns(queueSearch, compact, sort), [queueSearch, compact, sort]);

  const activeFilterCount = useMemo(() => countActiveQueueFilters(parsedFilters), [parsedFilters]);
  const hasActiveFilters = activeFilterCount > 0;

  const clearFilters = () => {
    updateQueue({
      q: undefined,
      state: undefined,
      type: undefined,
      priority: undefined,
      category: undefined,
      from: undefined,
      to: undefined,
      overdue: undefined,
      owner: undefined,
    });
  };

  const handleRefresh = () => {
    void refetch();
    if (canManage) void refetchStats();
  };

  const handleTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<ServiceDeskTicket> | SorterResult<ServiceDeskTicket>[],
  ) => {
    const nextPage = pagination.current ?? 1;
    const nextPageSize = pagination.pageSize ?? 10;
    const active = Array.isArray(sorter) ? sorter[0] : sorter;
    const field = SORTABLE_COLUMNS[active?.columnKey as keyof typeof SORTABLE_COLUMNS] as SortField | undefined;
    const nextSort = field && active?.order ? `${active.order === 'descend' ? '-' : ''}${field}` : undefined;
    if (nextSort !== (params.get('sort') ?? undefined)) {
      updateQueue({ sort: nextSort });
      return;
    }
    updateQueue({
      page: nextPageSize === pageSize && nextPage > 1 ? nextPage : undefined,
      page_size: nextPageSize === 10 ? undefined : nextPageSize,
    });
  };

  const handleExport = async () => {
    try {
      setExportLoading(true);
      const fullData = await fetchServiceDeskTicketsForExport({
        ...queryParams,
        page: 1,
        page_size: Math.min(total || pageSize, 100),
      });
      const allTickets = [...fullData.tickets];
      let nextPage = 2;
      while (allTickets.length < fullData.total) {
        const nextData = await fetchServiceDeskTicketsForExport({
          ...queryParams,
          page: nextPage,
          page_size: fullData.page_size || 100,
        });
        if (nextData.tickets.length === 0) break;
        allTickets.push(...nextData.tickets);
        nextPage += 1;
      }
      await exportServiceDeskQueueExcel(allTickets, 'Service desk tickets');
      notify.success('Tickets exported', {
        description: `Exported ${allTickets.length} ${allTickets.length === 1 ? 'ticket' : 'tickets'} to Excel.`,
      });
    } catch (error) {
      notify.error('Unable to export tickets', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
    } finally {
      setExportLoading(false);
    }
  };

  const requestTypeOptions = useMemo(
    () =>
      TICKET_TYPE_OPTIONS.map((opt) => ({
        value: opt.value,
        searchLabel: `${opt.label} ${opt.description}`,
        label: <TicketTypeOptionLabel ticketType={opt.value} label={opt.label} />,
      })),
    [],
  );

  const priorityOptions = useMemo(
    () => (prioritiesData?.data ?? []).map((p) => ({ value: p.id, label: p.name })),
    [prioritiesData],
  );

  const categoryOptions = useMemo(
    () => (categoriesData?.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    [categoriesData],
  );

  const isUnassignedActive = ownershipScope === 'unassigned';
  const isMineActive = ownershipScope === 'mine';

  return (
    <div className={tableStyles.registerPage}>
      <PageHeader
        title="Service desk"
        description="Report a problem, follow your requests and work the queue."
        controls={
          <div className={styles.headerControls}>
            {canManage && (
              <TooltipButton
                responsive
                tooltip="Open service desk reports"
                icon={<BarChartOutlined />}
                onClick={() => navigate('/service-desk/reports')}
              >
                Reports
              </TooltipButton>
            )}
            <TooltipButton
              responsive
              tooltip="Open service desk work logs"
              icon={<ClockCircleOutlined />}
              onClick={() => navigate('/service-desk/work-logs')}
            >
              Work logs
            </TooltipButton>
            <TooltipButton
              responsive
              tooltip="Share feedback, report a bug, or request a feature"
              icon={<MessageOutlined />}
              onClick={() => setIsFeedbackModalOpen(true)}
            >
              Feedback
            </TooltipButton>
            <TooltipButton
              tooltip="Open a service desk ticket"
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsCreateModalOpen(true)}
            >
              New ticket
            </TooltipButton>
          </div>
        }
      />

      {canManage && stats && (
        <div className={styles.queueStatsGrid} role="region" aria-label="Service desk metrics">
          <div className={styles.statCard}>
            <div className={styles.statCopy}>
              <span className={styles.statLabel}>Unresolved tickets</span>
              <span className={styles.statValue}>{stats.open_total}</span>
              <span className={styles.statSubtext}>{stats.created} created · {stats.resolved} resolved in {stats.window_days} days</span>
            </div>
            <span className={styles.statIconBox} aria-hidden="true"><InboxOutlined /></span>
          </div>

          <button
            type="button"
            className={`${styles.statCard} ${styles.statCardWarning}`}
            aria-pressed={isUnassignedActive}
            title={isUnassignedActive ? 'Show all ownership' : 'Filter to unassigned tickets'}
            onClick={() => updateQueue({ owner: isUnassignedActive ? undefined : 'unassigned' })}
          >
            <div className={styles.statCopy}>
              <span className={styles.statLabel}>Unassigned</span>
              <span className={styles.statValue}>{stats.unassigned}</span>
              <span className={styles.statSubtext}>Unresolved tickets without an owner</span>
            </div>
            <span className={`${styles.statIconBox} ${stats.unassigned > 0 ? styles.toneWarning : ''}`} aria-hidden="true"><UserSwitchOutlined /></span>
          </button>

          {currentUserId ? (
            <button
              type="button"
              className={`${styles.statCard} ${styles.statCardInfo}`}
              aria-pressed={isMineActive}
              title={isMineActive ? 'Show all ownership' : 'Filter to tickets assigned to me'}
              onClick={() => updateQueue({ owner: isMineActive ? undefined : 'mine' })}
            >
              <div className={styles.statCopy}>
                <span className={styles.statLabel}>Assigned to me</span>
                <span className={styles.statValue}>{stats.mine_open}</span>
                <span className={styles.statSubtext}>My unresolved tickets</span>
              </div>
              <span className={styles.statIconBox} aria-hidden="true"><TeamOutlined /></span>
            </button>
          ) : (
            <div className={styles.statCard}>
              <div className={styles.statCopy}>
                <span className={styles.statLabel}>Assigned to me</span>
                <span className={styles.statValue}>{stats.mine_open}</span>
                <span className={styles.statSubtext}>My unresolved tickets</span>
              </div>
              <span className={styles.statIconBox} aria-hidden="true"><TeamOutlined /></span>
            </div>
          )}

          <button
            type="button"
            className={`${styles.statCard} ${styles.statCardDanger}`}
            aria-pressed={overdueOnly}
            title={overdueOnly ? 'Show all tickets' : 'Show only overdue tickets'}
            onClick={() => updateQueue({ overdue: overdueOnly ? undefined : 1 })}
          >
            <div className={styles.statCopy}>
              <span className={styles.statLabel}>Overdue</span>
              <span className={styles.statValue}>{stats.overdue}</span>
              <span className={styles.statSubtext}>
                Past SLA or due date · {stats.sla?.paused ?? 0} SLA paused
              </span>
            </div>
            <span
              className={`${styles.statIconBox} ${stats.overdue > 0 ? styles.toneDanger : ''}`}
              aria-hidden="true"
            >
              <AlertOutlined />
            </span>
          </button>

          {stats.csat_responses > 0 && (
            <div className={styles.statCard}>
              <div className={styles.statCopy}>
                <span className={styles.statLabel}>Satisfaction (CSAT)</span>
                <span className={styles.statValue}>
                  {stats.csat_average !== null ? `${stats.csat_average.toFixed(1)} / 5` : '–'}
                </span>
                <span className={styles.statSubtext}>
                  {stats.csat_responses} {stats.csat_responses === 1 ? 'rating' : 'ratings'} in {stats.window_days} days
                </span>
              </div>
              <span className={styles.statIconBox} aria-hidden="true">
                <StarOutlined />
              </span>
            </div>
          )}
        </div>
      )}

      <Card className={`${tableStyles.tableCard} ${tableStyles.registerCard}`}>
        <div className={tableStyles.registerHeading}>
          <div>
            <Typography.Title level={2} style={{ margin: 0 }}>
              Your service desk queue
            </Typography.Title>
            <Typography.Text type="secondary" role="status">
              {isError ? 'Queue unavailable' : isFetching ? 'Loading tickets…' : `${total} ${total === 1 ? 'ticket' : 'tickets'}${hasActiveFilters ? ' matching filters' : ''}`}
            </Typography.Text>
          </div>
          {compact ? (
            <Select
              aria-label="Filter tickets by lifecycle state"
              value={systemStateFilter ?? 'all'}
              options={lifecycleOptions}
              onChange={(value) => updateQueue({ state: value === 'all' ? undefined : value })}
              style={{ width: '100%' }}
            />
          ) : (
            <Segmented
              aria-label="Filter tickets by lifecycle state"
              value={systemStateFilter ?? 'all'}
              onChange={(value) => updateQueue({ state: value === 'all' ? undefined : String(value) })}
              options={lifecycleOptions}
            />
          )}
        </div>

        <div className={styles.queueCommandBar}>
          <div className={styles.queueSearchGroup}>
            <FullTextSearch
              className={`${tableStyles.search} ${styles.queueSearch}`}
              value={searchInput}
              onSearch={(value) => updateQueue({ q: value.trim() })}
              placeholder="Search tickets by key, subject, description…"
            />
            <Button
              className={`${styles.overdueBtn} ${overdueOnly ? styles.overdueBtnActive : ''}`}
              icon={<AlertOutlined />}
              danger={overdueOnly}
              type={overdueOnly ? 'primary' : 'default'}
              aria-pressed={overdueOnly}
              title="Unfinished tickets past their SLA resolution time or due date"
              onClick={() => updateQueue({ overdue: overdueOnly ? undefined : 1 })}
            >
              <span>Overdue</span>
              {canManage && stats && stats.overdue > 0 && (
                <span className={styles.overdueCountBadge}>{stats.overdue}</span>
              )}
            </Button>
          </div>

          <div className={styles.queueUtilityActions}>
            {canManage && (
              <SavedViews
                params={params}
                onOpen={(query) => {
                  setSelected([]);
                  setParams(new URLSearchParams(query), { replace: true, preventScrollReset: true });
                }}
              />
            )}
            <ExpandTableButton<ServiceDeskTicket>
              title="Service desk tickets"
              columns={columns}
              rows={rows}
              rowKey={(record) => String(record.id ?? record.key)}
              loading={isFetching}
              pagination={{
                page,
                pageSize,
                total,
                pageSizeOptions: [10, 25, 50, 100],
                onChange: (nextPage, nextPageSize) => updateQueue({
                  page: nextPageSize === pageSize && nextPage > 1 ? nextPage : undefined,
                  page_size: nextPageSize === 10 ? undefined : nextPageSize,
                }),
              }}
              itemLabel="ticket"
              itemPlural="tickets"
            />
            <TooltipButton
              responsive
              tooltip="Reload tickets"
              icon={<ReloadOutlined />}
              loading={isFetching}
              onClick={handleRefresh}
            >
              Refresh
            </TooltipButton>
            <TooltipButton
              responsive
              tooltip="Export tickets to Excel"
              disabledReason="No tickets to export"
              icon={<ExportOutlined />}
              loading={exportLoading}
              disabled={total === 0}
              onClick={() => void handleExport()}
            >
              Export
            </TooltipButton>
          </div>
        </div>

        <div className={styles.queueFilterBar} role="search" aria-label="Filter service desk tickets">
          <div className={styles.queueFilterGrid}>
            <div className={styles.filterField}>
              <label htmlFor="queue-filter-request-type" className={styles.filterFieldLabel}>
                Request type
              </label>
              <Select<string>
                id="queue-filter-request-type"
                aria-label="Filter by request type"
                placeholder="All request types"
                allowClear
                showSearch={{ optionFilterProp: 'searchLabel' }}
                value={ticketTypeFilter}
                onChange={(val) => {
                  updateQueue({ type: val });
                }}
                className={`${styles.filterFieldControl} ${ticketTypeFilter ? styles.filterFieldActive : ''}`}
                options={requestTypeOptions}
              />
            </div>

            <div className={styles.filterField}>
              <label htmlFor="queue-filter-ownership" className={styles.filterFieldLabel}>
                Ownership
              </label>
              <Select<OwnershipScope>
                id="queue-filter-ownership"
                aria-label="Filter by ownership"
                value={ownershipScope}
                onChange={(val) => {
                  updateQueue({ owner: val === 'all' ? undefined : val });
                }}
                className={`${styles.filterFieldControl} ${ownershipScope !== 'all' ? styles.filterFieldActive : ''}`}
                options={[
                  { value: 'all', label: 'All ownership' },
                  ...(currentUserId
                    ? [
                        { value: 'mine' as const, label: 'Assigned to me' },
                        { value: 'requested_by_me' as const, label: 'Requested by me' },
                      ]
                    : []),
                  { value: 'unassigned', label: 'Unassigned only' },
                ]}
              />
            </div>

            <div className={styles.filterField}>
              <label htmlFor="queue-filter-priority" className={styles.filterFieldLabel}>
                Priority
              </label>
              <Select<number>
                id="queue-filter-priority"
                aria-label="Filter by priority"
                placeholder="All priorities"
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                value={priorityIdFilter}
                onChange={(val) => {
                  updateQueue({ priority: val });
                }}
                className={`${styles.filterFieldControl} ${priorityIdFilter !== undefined ? styles.filterFieldActive : ''}`}
                options={priorityOptions}
              />
            </div>

            <div className={styles.filterField}>
              <label htmlFor="queue-filter-category" className={styles.filterFieldLabel}>
                Category
              </label>
              <Select<number>
                id="queue-filter-category"
                aria-label="Filter by category"
                placeholder="All categories"
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                value={categoryIdFilter}
                onChange={(val) => {
                  updateQueue({ category: val });
                }}
                className={`${styles.filterFieldControl} ${categoryIdFilter !== undefined ? styles.filterFieldActive : ''}`}
                options={categoryOptions}
              />
            </div>

            <div className={`${styles.filterField} ${styles.filterFieldDate}`}>
              <label htmlFor="queue-filter-created" className={styles.filterFieldLabel}>
                Created date
              </label>
              <DatePicker.RangePicker
                id="queue-filter-created"
                aria-label="Filter by created date"
                format="DD MMM YYYY"
                placeholder={['Start date', 'End date']}
                allowEmpty={[true, true]}
                value={createdFrom || createdTo ? [createdFrom ? dayjs(createdFrom) : null, createdTo ? dayjs(createdTo) : null] : null}
                disabledDate={(day) => day.isAfter(dayjs(), 'day')}
                presets={CREATED_PRESETS}
                onChange={(range) => {
                  updateQueue({ from: range?.[0]?.format('YYYY-MM-DD'), to: range?.[1]?.format('YYYY-MM-DD') });
                }}
                className={`${styles.filterFieldControl} ${createdFrom || createdTo ? styles.filterFieldActive : ''}`}
              />
            </div>
          </div>

          {hasActiveFilters && (
            <Button
              className={styles.filterResetBtn}
              icon={<ClearOutlined />}
              onClick={clearFilters}
            >
              Reset ({activeFilterCount})
            </Button>
          )}
        </div>

        {canManage && selected.length > 0 && (
          <QueueBulkBar
            selected={selected}
            priorityOptions={priorityOptions}
            onClear={() => setSelected([])}
            onDone={(remaining) => {
              setSelected(remaining);
              handleRefresh();
            }}
          />
        )}

        {isError && <InlineAlert variant="error" title="Unable to load the service desk queue" onRetry={() => void refetch()} />}
        {(!isError || rows.length > 0) && <Table<ServiceDeskTicket>
          className={tableStyles.table}
          columns={columns}
          tableLayout="auto"
          dataSource={rows}
          rowKey={(record) => String(record.id ?? record.key)}
          loading={{ spinning: isFetching && rows.length > 0, description: 'Loading tickets...' }}
          locale={{
            emptyText: isFetching ? <TableSkeleton columns={7} label="Loading tickets" /> : (
              hasActiveFilters ? (
                <TableEmpty
                  title="No matching tickets"
                  description="Try a broader search or reset the filters."
                  action={<Button onClick={clearFilters}>Reset filters</Button>}
                />
              ) : (
                <TableEmpty
                  title="No tickets yet"
                  description="Create a ticket to get help from the service desk team."
                  action={<Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateModalOpen(true)}>New ticket</Button>}
                />
              )
            ),
          }}
          onChange={handleTableChange}
          rowSelection={canManage ? {
            selectedRowKeys: selected.map(({ id }) => String(id)),
            onChange: (_keys, items) => setSelected(items.map((item) => ({ id: Number(item.id), key: item.key }))),
            columnWidth: 40,
          } : undefined}
          onRow={(record) => ({
            style: { cursor: record.key ? 'pointer' : undefined },
            onClick: (event) => {
              const target = event.target as HTMLElement | null;
              if (target?.closest('a, button, input, .lm-ui-select')) return;
              if (record.key) {
                navigate(`/service-desk/${encodeURIComponent(record.key)}`, { state: { queueSearch } });
              }
            },
          })}
          pagination={{
            total,
            pageSizeOptions: [5, 10, 25, 50],
            pageSize,
            showQuickJumper: !compact,
            showSizeChanger: !compact,
            defaultPageSize: 10,
            current: page,
            showTotal: (count, range) => `${range[0]}–${range[1]} of ${count} tickets`,
          }}
          scroll={compact ? undefined : { x: 1200 }}
        />}
      </Card>

      <CreateServiceDeskTicketModal
        open={isCreateModalOpen}
        onCancel={() => setIsCreateModalOpen(false)}
        onSuccess={(key) => {
          setIsCreateModalOpen(false);
          handleRefresh();
          navigate(`/service-desk/${encodeURIComponent(key)}`, { state: { queueSearch } });
        }}
      />

      <FeedbackModal
        open={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        onCreated={() => {
          handleRefresh();
        }}
      />
    </div>
  );
}

export const ServiceDeskQueue = ServiceDeskTickets;
