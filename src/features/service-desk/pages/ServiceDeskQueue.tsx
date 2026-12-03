import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { TablePaginationConfig } from 'antd/es/table';
import type { SorterResult } from 'antd/es/table/interface';
import { Button, Card, Col, DatePicker, Grid, Row, Segmented, Select, Table, Typography } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  AlertOutlined,
  ClearOutlined,
  ClockCircleOutlined,
  ExportOutlined,
  InboxOutlined,
  MessageOutlined,
  PlusOutlined,
  StarOutlined,
  TeamOutlined,
  UndoOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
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
import FeedbackModal from '../components/FeedbackModal';
import {
  buildServiceDeskTicketColumns,
  SORTABLE_COLUMNS,
  type QueueSort,
  type SortField,
} from '../components/ServiceDeskQueue.columns';
import styles from '../components/ServiceDeskTickets.module.css';
import { TICKET_TYPE_OPTIONS } from '../ticketPresentation';
import type { ServiceDeskTicket, ServiceDeskTicketQueryParams } from '../types';
import { exportServiceDeskQueueExcel } from '../utils/export';

type OwnershipScope = 'all' | 'mine' | 'unassigned' | 'requested_by_me';

const lifecycleOptions = [
  { label: 'All tickets', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'In Progress', value: 'active' },
  { label: 'Waiting', value: 'waiting' },
  { label: 'Resolved & Closed', value: 'done' },
];

const validTicketTypes = new Set<string>(TICKET_TYPE_OPTIONS.map((option) => option.value));

/** A `YYYY-MM-DD` query value, or undefined when missing or not a real date. */
function isoDay(value: string | null): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).isValid() ? value : undefined;
}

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

function positiveInteger(value: string | null) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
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
  const page = positiveInteger(params.get('page')) ?? 1;
  const size = Number(params.get('page_size'));
  const pageSize = [5, 10, 25, 50].includes(size) ? size : 10;
  const searchInput = params.get('q') ?? '';
  const state = params.get('state');
  const systemStateFilter = state && ['open', 'active', 'waiting', 'done'].includes(state) ? state : undefined;
  const rawType = params.get('type');
  const ticketTypeFilter = rawType && validTicketTypes.has(rawType) ? rawType : undefined;
  const priorityIdFilter = positiveInteger(params.get('priority'));
  const categoryIdFilter = positiveInteger(params.get('category'));
  // Created-date range as calendar days (YYYY-MM-DD) in the URL; sent as local start/end-of-day instants.
  const createdFrom = isoDay(params.get('from'));
  const createdTo = isoDay(params.get('to'));
  // `sort=-created_at` style, as the API's `ordering`; none means the server default (priority, then oldest).
  const sort = parseSort(params.get('sort'));
  const overdueOnly = params.get('overdue') === '1';
  const owner = params.get('owner');
  const ownershipScope: OwnershipScope =
    owner === 'unassigned' || owner === 'mine' || owner === 'requested_by_me' ? owner : 'all';

  function updateQueue(changes: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    setParams(next, { replace: true, preventScrollReset: true });
  }

  const { data: categoriesData } = useGetServiceDeskCategoriesQuery({});
  const { data: prioritiesData } = useGetServiceDeskPrioritiesQuery({});
  const { data: statsData, refetch: refetchStats } = useServiceDeskTicketsStatsRetrieveQuery(
    {},
    { skip: !canManage },
  );

  const queryParams = useMemo<ServiceDeskTicketQueryParams>(() => {
    const params: ServiceDeskTicketQueryParams = {
      page,
      page_size: pageSize,
      search: searchInput || undefined,
      system_state: systemStateFilter,
      ticket_type: ticketTypeFilter,
      priority_id: priorityIdFilter,
      category_id: categoryIdFilter,
      created_after: createdFrom ? dayjs(createdFrom).startOf('day').toISOString() : undefined,
      created_before: createdTo ? dayjs(createdTo).endOf('day').toISOString() : undefined,
      ordering: sort ? `${sort.order === 'descend' ? '-' : ''}${sort.field}` : undefined,
      overdue: overdueOnly || undefined,
    };
    if (ownershipScope === 'mine' && currentUserId) {
      params.assignee_id = currentUserId;
    } else if (ownershipScope === 'unassigned') {
      params.unassigned = true;
    } else if (ownershipScope === 'requested_by_me' && currentUserId) {
      params.requester_id = currentUserId;
    }
    return params;
  }, [
    page,
    pageSize,
    searchInput,
    systemStateFilter,
    ticketTypeFilter,
    priorityIdFilter,
    categoryIdFilter,
    createdFrom,
    createdTo,
    sort,
    overdueOnly,
    ownershipScope,
    currentUserId,
  ]);

  const { data, isError, isFetching, refetch } = useGetServiceDeskTicketsQuery(queryParams);

  const rows = data?.tickets ?? [];
  const total = data?.total ?? data?.count ?? 0;
  const stats = statsData?.data;
  const columns = useMemo(() => buildServiceDeskTicketColumns(queueSearch, compact, sort), [queueSearch, compact, sort]);

  const hasActiveFilters = Boolean(
    searchInput ||
      systemStateFilter ||
      ticketTypeFilter ||
      priorityIdFilter !== undefined ||
      categoryIdFilter !== undefined ||
      createdFrom ||
      createdTo ||
      overdueOnly ||
      ownershipScope !== 'all',
  );

  const clearFilters = () => {
    updateQueue({ q: undefined, state: undefined, type: undefined, priority: undefined, category: undefined, from: undefined, to: undefined, overdue: undefined, owner: undefined });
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
      await exportServiceDeskQueueExcel(allTickets, 'Service Desk tickets');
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

  const priorityOptions = useMemo(
    () => (prioritiesData?.data ?? []).map((p) => ({ value: p.id, label: p.name })),
    [prioritiesData],
  );

  const categoryOptions = useMemo(
    () => (categoriesData?.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    [categoriesData],
  );

  return (
    <div className={tableStyles.registerPage}>
      <PageHeader
        title="Service Desk"
        controls={<Button icon={<ClockCircleOutlined />} onClick={() => navigate('/service-desk/work-logs')}>Work logs</Button>}
      />

      {canManage && stats && (
        <div className={styles.queueStatsGrid} role="region" aria-label="Service Desk metrics">
          <div className={styles.statCard}>
            <div className={styles.statCopy}>
              <span className={styles.statLabel}>Unresolved tickets</span>
              <span className={styles.statValue}>{stats.open_total}</span>
              <span className={styles.statSubtext}>{stats.created} created · {stats.resolved} resolved in {stats.window_days} days</span>
            </div>
            <span className={`${styles.statIconBox} ${styles.toneInfo}`} aria-hidden="true"><InboxOutlined /></span>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statCopy}>
              <span className={styles.statLabel}>Unassigned</span>
              <span className={styles.statValue}>{stats.unassigned}</span>
              <span className={styles.statSubtext}>Unresolved tickets without an owner</span>
            </div>
            <span className={`${styles.statIconBox} ${styles.toneWarning}`} aria-hidden="true"><UserSwitchOutlined /></span>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statCopy}>
              <span className={styles.statLabel}>Assigned to me</span>
              <span className={styles.statValue}>{stats.mine_open}</span>
              <span className={styles.statSubtext}>My unresolved tickets</span>
            </div>
            <span className={`${styles.statIconBox} ${styles.toneInfo}`} aria-hidden="true"><TeamOutlined /></span>
          </div>

          <button
            type="button"
            className={styles.statCard}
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
              className={`${styles.statIconBox} ${stats.overdue > 0 ? styles.toneDanger : styles.toneNeutral}`}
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
              <span className={`${styles.statIconBox} ${styles.toneSuccess}`} aria-hidden="true">
                <StarOutlined />
              </span>
            </div>
          )}
        </div>
      )}

      <Card className={`${tableStyles.tableCard} ${tableStyles.registerCard}`}>
        <div className={tableStyles.registerHeading}>
          <div>
            <Typography.Title level={4} style={{ margin: 0 }}>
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

        <Row className={tableStyles.toolbar}>
          <Col flex="auto">
            <div className={styles.filterRow}>
              <FullTextSearch
                className={tableStyles.search}
                value={searchInput}
                onSearch={(value) => updateQueue({ q: value.trim() })}
                placeholder="Search tickets by key, subject, description…"
              />
              <Select<OwnershipScope>
                aria-label="Filter by ownership"
                value={ownershipScope}
                onChange={(val) => {
                  updateQueue({ owner: val === 'all' ? undefined : val });
                }}
                style={{ width: 165 }}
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
              <Select<string>
                aria-label="Filter by type"
                placeholder="All types"
                allowClear
                value={ticketTypeFilter}
                onChange={(val) => {
                  updateQueue({ type: val });
                }}
                style={{ width: 155 }}
                options={TICKET_TYPE_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
              />
              <Select<number>
                aria-label="Filter by priority"
                placeholder="All priorities"
                allowClear
                value={priorityIdFilter}
                onChange={(val) => {
                  updateQueue({ priority: val });
                }}
                style={{ width: 145 }}
                options={priorityOptions}
              />
              <Select<number>
                aria-label="Filter by category"
                placeholder="All categories"
                allowClear
                value={categoryIdFilter}
                onChange={(val) => {
                  updateQueue({ category: val });
                }}
                style={{ width: 160 }}
                options={categoryOptions}
              />
              <DatePicker.RangePicker
                aria-label="Filter by created date"
                format="DD MMM YYYY"
                placeholder={['Created from', 'Created to']}
                allowEmpty={[true, true]}
                value={createdFrom || createdTo ? [createdFrom ? dayjs(createdFrom) : null, createdTo ? dayjs(createdTo) : null] : null}
                disabledDate={(day) => day.isAfter(dayjs(), 'day')}
                presets={CREATED_PRESETS}
                onChange={(range) => {
                  updateQueue({ from: range?.[0]?.format('YYYY-MM-DD'), to: range?.[1]?.format('YYYY-MM-DD') });
                }}
                style={{ width: 250 }}
              />
              <Button
                icon={<AlertOutlined />}
                danger={overdueOnly}
                type={overdueOnly ? 'primary' : 'default'}
                aria-pressed={overdueOnly}
                title="Unfinished tickets past their SLA resolution time or due date"
                onClick={() => updateQueue({ overdue: overdueOnly ? undefined : 1 })}
              >
                Overdue
              </Button>
              {hasActiveFilters && (
                <Button
                  size="small"
                  icon={<ClearOutlined />}
                  onClick={clearFilters}
                  style={{ height: 30 }}
                >
                  Reset
                </Button>
              )}
            </div>
          </Col>
          <Col flex="none" className={tableStyles.actions}>
            <TooltipButton
              responsive
              tooltip="Reload tickets"
              icon={<UndoOutlined />}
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
          </Col>
        </Row>

        {isError && <InlineAlert variant="error" title="Unable to load the service desk queue" onRetry={() => void refetch()} />}
        {(!isError || rows.length > 0) && <Table<ServiceDeskTicket>
          className={tableStyles.table}
          columns={columns}
          tableLayout="auto"
          dataSource={rows}
          rowKey={(record) => String(record.id ?? record.key)}
          loading={{ spinning: isFetching, description: 'Loading tickets...' }}
          locale={{
            emptyText: hasActiveFilters
              ? 'No tickets match these filters. Try a broader search or reset the filters.'
              : 'No tickets yet. Create a ticket to get help from the service desk team.',
          }}
          onChange={handleTableChange}
          onRow={(record) => ({
            style: { cursor: record.key ? 'pointer' : undefined },
            onClick: (event) => {
              const target = event.target as HTMLElement | null;
              if (target?.closest('a, button, input, .ant-select')) return;
              if (record.key) {
                navigate(`/service-desk/${encodeURIComponent(record.key)}`, { state: { queueSearch } });
              }
            },
          })}
          sticky={{ offsetHeader: 60 }}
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
