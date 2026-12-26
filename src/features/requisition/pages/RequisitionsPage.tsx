import dayjs from 'dayjs';
import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  Space,
  Typography,
  Segmented,
  Checkbox,
  Cascader,
} from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { ExpandTableButton } from '@/components/tables/ExpandTableButton';
import type { ColumnsType, TablePaginationConfig } from '@/components/ui/controls';
import type { SorterResult } from '@/components/ui/controls';
import {
  PlusOutlined,
  ReloadOutlined,
  DollarOutlined,
  ShopOutlined,
  OrderedListOutlined,
  SafetyCertificateOutlined,
  ClockCircleOutlined,
} from '@/shared/icons';
import { MetricCard, WorkspaceHero } from '@/features/finance/components/FinanceWorkspace';
import { DisplayCurrencySwitch, useMoneyDisplay } from '@/shared/currency';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { usePermission } from '@/features/auth/hooks/useCan';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisition, IRequisitionQueryParams } from '../types';
import {
  useGetRequisitionByIdQuery,
  useGetRequisitionSourceUnitsQuery,
  useGetEveryRequisitionQuery,
  useGetRequisitionsQuery,
} from '../api';
import { useGetRequisitionRegisterSummaryQuery } from '../receivingApi';
import { CreateRequisitionModal } from '../components/CreateRequisitionModal';
import { EditRequisitionDraftModal } from '../components/EditRequisitionDraftModal';
import { RequisitionDetailDrawer } from '../components/RequisitionDetailDrawer';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { FIELD } from '../labels';
import { RefLabeled } from '../components/RefId';
import { DocKey } from '@/shared/components/DocKey';
import { requisitionLink } from '../links';
import { countLabel } from '@/shared/utils/countLabel';
import { inDayRange, isRangeActive, pageOf, sortRows, type DayRange, type SortDirection } from '@/shared/utils/dateRange';
import { DateRangeFilter } from '@/shared/components/DateRangeFilter';

/** Agreed total when recorded, otherwise the sum of the priced lines (the company often quotes later). */
const estimatedAmount = (requisition: IRequisition): number => {
  const total = Number(requisition.total_amount) || 0;
  return total > 0 ? total : Number(requisition.lines_total) || 0;
};
import { requisitionStatusLabel, requisitionStatusTone } from '@/shared/status/statusTone';

const EMPTY_REQUISITIONS: IRequisition[] = [];

type SortField = 'request_date' | 'needed_by_date' | 'amount' | 'items';

type StatusFilter = 'all' | 'draft' | 'submitted' | 'ordered' | 'received' | 'returned' | 'cancelled';

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All requisitions' },
  { value: 'draft', label: 'Drafts' },
  { value: 'submitted', label: 'Sent' },
  { value: 'ordered', label: 'Ordered / approved' },
  { value: 'received', label: 'Received' },
  { value: 'returned', label: 'Returned' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const RequisitionsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'all' | 'shared'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [overdueOnly, setOverdueOnly] = useState(false);
  // Internal transfers from one department (and group): [departmentId, groupId?].
  const [sourceUnit, setSourceUnit] = useState<number[]>([]);
  const [requestRange, setRequestRange] = useState<DayRange>({});
  const [neededRange, setNeededRange] = useState<DayRange>({});
  const [sort, setSort] = useState<{ field?: SortField; order?: SortDirection }>({});
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  // Storekeepers and auditors open the register too; requesters raise requisitions. Someone who only receives
  // (no role does today: storekeepers are also coordinators or admins) would raise internal transfers only.
  const canRequest = usePermission('procurement.request');
  const canReceive = usePermission('procurement.receive');
  const transferOnly = !canRequest && canReceive;
  const filtered = Boolean(search) || scope !== 'all' || statusFilter !== 'all' || overdueOnly
    || sourceUnit.length > 0 || isRangeActive(requestRange) || isRangeActive(neededRange);
  const clearFilters = () => {
    setSearch('');
    setScope('all');
    setStatusFilter('all');
    setOverdueOnly(false);
    setSourceUnit([]);
    setRequestRange({});
    setNeededRange({});
    setPage(1);
  };
  const { data: sourceUnits = [] } = useGetRequisitionSourceUnitsQuery();
  const sourceFilter = { source_department: sourceUnit[0], source_group: sourceUnit[1] };
  const [selectedRequisition, setSelectedRequisition] = useState<IRequisition | null>(null);
  const [editingRequisition, setEditingRequisition] = useState<IRequisition | null>(null);

  const debouncedSearch = useDebouncedValue(search, 300);

  // Filters run on the server so the page count, the tabs and the totals describe the whole register. The list API
  // takes no date range and sorts by dates only, so a date filter or an amount or item sort reads every matching
  // requisition and filters, sorts and pages them here; the count still covers the whole result.
  const serverFilters = {
    shared_with_me: scope === 'shared',
    status: statusFilter === 'all' ? undefined : statusFilter,
    q: debouncedSearch || undefined,
    overdue: overdueOnly || undefined,
    ...sourceFilter,
  };
  const clientSide = isRangeActive(requestRange) || isRangeActive(neededRange) || sort.field === 'amount' || sort.field === 'items';
  const serverOrdering = sort.order && (sort.field === 'request_date' || sort.field === 'needed_by_date')
    ? (`${sort.order === 'descend' ? '-' : ''}${sort.field}` as IRequisitionQueryParams['ordering'])
    : undefined;
  const paged = useGetRequisitionsQuery(
    { page, page_size: pageSize, ordering: serverOrdering, ...serverFilters },
    { skip: clientSide },
  );
  const every = useGetEveryRequisitionQuery(serverFilters, { skip: !clientSide });
  const isFetching = clientSide ? every.isFetching : paged.isFetching;
  const refetch = clientSide ? every.refetch : paged.refetch;
  const loadError = clientSide ? every.error : paged.error;
  const { data: summary, isError: summaryFailed } = useGetRequisitionRegisterSummaryQuery({
    shared_with_me: scope === 'shared',
    q: debouncedSearch || undefined,
    ...sourceFilter,
  });

  const money = useMoneyDisplay();
  const matching = useMemo(() => {
    if (!clientSide) return null;
    const rows = (every.data ?? EMPTY_REQUISITIONS).filter(
      (row) => inDayRange(row.request_date, requestRange) && inDayRange(row.needed_by_date, neededRange),
    );
    if (!sort.field || !sort.order) return rows;
    const key = (row: IRequisition): string | number | null => {
      if (sort.field === 'request_date') return row.request_date || null;
      if (sort.field === 'needed_by_date') return row.needed_by_date || null;
      if (sort.field === 'items') return row.item_count ?? 0;
      const amount = estimatedAmount(row);
      if (amount <= 0) return null;
      // Mixed currencies sort by their value in the display currency when one is picked.
      return money.total([{ amount, currency: row.currency }])?.total ?? amount;
    };
    return sortRows(rows, key, sort.order);
  }, [clientSide, every.data, requestRange, neededRange, sort, money]);
  const requisitions = matching ? pageOf(matching, page, pageSize) : paged.data?.data ?? EMPTY_REQUISITIONS;
  const totalCount = matching ? matching.length : paged.data?.pagination?.count ?? requisitions.length;
  const statusCount = (value: StatusFilter) =>
    value === 'all' ? summary?.total_count : summary?.status_counts[value];
  const totals = summary?.estimated_totals ?? [];
  // Estimated amount card: one figure on the value line. Mixed currencies show the converted sum when a display
  // currency is picked, otherwise the largest currency, with the others named in the note. Zero totals are left out.
  const priced = totals
    .map((t) => ({ amount: Number(t.amount), currency: t.currency }))
    .filter((t) => t.amount !== 0)
    .sort((a, b) => b.amount - a.amount);
  const convertedTotal = money.total(totals.map((t) => ({ amount: Number(t.amount), currency: t.currency })));
  const amountCard = (() => {
    if (priced.length === 0) return { value: '—', note: 'Nothing priced yet · excluding cancelled' };
    if (priced.length === 1) return { value: money.format(priced[0].amount, priced[0].currency), note: 'Excluding cancelled' };
    if (convertedTotal) {
      return {
        value: convertedTotal.text,
        note: convertedTotal.complete
          ? `${countLabel(priced.length, 'currency', 'currencies')} converted, approximate · excluding cancelled`
          : `${convertedTotal.unconverted.join(', ')} has no rate, left out · excluding cancelled`,
      };
    }
    const [main, ...others] = priced;
    return {
      value: money.format(main.amount, main.currency),
      note: `+ ${others.map((t) => money.format(t.amount, t.currency)).join(' + ')} · not converted · excluding cancelled`,
    };
  })();

  // Notifications link to `/requisitions?open=<id>`: open that requisition once it is loaded.
  const [params, setParams] = useSearchParams();
  const openId = Number(params.get('open')) || 0;
  const { data: linked, error: linkError } = useGetRequisitionByIdQuery(openId, { skip: !openId });
  useEffect(() => {
    if (!openId || !linkError) return;
    // A link to a requisition that is gone or no longer shared with this person: say so, and drop the link.
    const missing = typeof linkError === 'object' && 'status' in linkError && linkError.status === 404;
    notify.error('Unable to open the requisition', {
      description: missing
        ? `RQN-${String(openId).padStart(6, '0')} no longer exists or is not shared with you.`
        : getApiErrorMessage(linkError, 'Please try again.'),
    });
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('open');
      return next;
    }, { replace: true });
  }, [openId, linkError, setParams]);
  useEffect(() => {
    if (!openId || !linked || linked.id !== openId) return;
    queueMicrotask(() => setSelectedRequisition(linked));
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('open');
      return next;
    }, { replace: true });
  }, [openId, linked, setParams]);

  const handleTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<IRequisition> | SorterResult<IRequisition>[],
  ) => {
    const next = Array.isArray(sorter) ? sorter[0] : sorter;
    const field = next?.order ? (next.columnKey as SortField) : undefined;
    const order = next?.order ?? undefined;
    if (field !== sort.field || order !== sort.order) {
      setSort({ field, order });
      setPage(1);
      return;
    }
    setPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 10);
  };
  const sortOrderFor = (field: SortField) => (sort.field === field ? sort.order ?? null : null);

  const columns: ColumnsType<IRequisition> = [
    {
      title: FIELD.requestNo,
      dataIndex: 'purchase_order_number',
      key: 'purchase_order_number',
      width: 190,
      render: (val: string, record: IRequisition) => {
        const reference = val ? (
          <RefLabeled label={(record.channel?.value ?? 'company_procurement') === 'company_procurement' ? 'Company PO' : 'Agreement'} value={val} />
        ) : record.company_request_number ? (
          <RefLabeled label="Company PR" value={record.company_request_number} />
        ) : null;
        return (
          <div className={styles.keyCell}>
            <DocKey value={record.requisition_number} to={requisitionLink(record.id)} onClick={() => setSelectedRequisition(record)} />
            {reference && <div className={styles.rowMeta}>{reference}</div>}
          </div>
        );
      },
    },
    {
      title: 'Vendor / counterparty',
      dataIndex: 'supplier',
      key: 'supplier',
      ellipsis: true,
      render: (text: string) => text || <span className={styles.rowMeta}>Chosen by company</span>,
    },
    {
      title: FIELD.requestDate,
      dataIndex: 'request_date',
      key: 'request_date',
      width: 136,
      sorter: true,
      sortOrder: sortOrderFor('request_date'),
      render: (value: string) => (value ? dayjs(value).format('DD MMM YYYY') : '—'),
    },
    {
      title: FIELD.requiredDate,
      dataIndex: 'needed_by_date',
      key: 'needed_by_date',
      width: 148,
      sorter: true,
      sortOrder: sortOrderFor('needed_by_date'),
      render: (value: string | null, record: IRequisition) => (
        <div className={styles.dateCell}>
          <span>{value ? dayjs(value).format('DD MMM YYYY') : '—'}</span>
          {record.is_overdue && <StatusBadge fit tone="danger" label="Overdue" />}
        </div>
      ),
    },
    {
      title: FIELD.estimatedAmount,
      dataIndex: 'total_amount',
      key: 'amount',
      align: 'right',
      width: 168,
      sorter: true,
      sortOrder: sortOrderFor('amount'),
      render: (_val: string, record: IRequisition) => {
        const amount = estimatedAmount(record);
        return amount > 0
          ? <span className={styles.amount} title={money.original(amount, record.currency)}>{money.format(amount, record.currency)}</span>
          : <span className={styles.rowMeta}>To be quoted</span>;
      },
    },
    {
      title: 'Items',
      dataIndex: 'item_count',
      key: 'items',
      align: 'right',
      width: 100,
      sorter: true,
      sortOrder: sortOrderFor('items'),
      render: (count: number) => <span className={styles.mutedTag}>{count} {count === 1 ? 'item' : 'items'}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 184,
      render: (status: string, record: IRequisition) => {
        return <StatusBadge tone={requisitionStatusTone(status)} label={record.status_label || requisitionStatusLabel(status)} />;
      },
    },
  ];

  return (
    <div className={`${styles.workspace} ${styles.register} ${tableStyles.registerPage}`}>
      <WorkspaceHero
        eyebrow="Procurement / Requisitions"
        title="Requisitions"
        description="Request goods for the lab, follow each requisition to delivery and confirm what arrived."
        icon={<ShopOutlined />}
        actions={
          <Space wrap>
            <DisplayCurrencySwitch />
            <Button icon={<ReloadOutlined />} onClick={() => void refetch()} loading={isFetching}>
              Refresh
            </Button>
            {(canRequest || transferOnly) && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>
                {transferOnly ? 'New internal transfer' : 'New requisition'}
              </Button>
            )}
          </Space>
        }
      />

      <div className={styles.metricGrid}>
        <MetricCard label="Requisitions" value={summaryFailed ? '—' : (summary?.total_count ?? totalCount).toLocaleString()} note={summaryFailed ? 'Unable to load the totals' : `${countLabel(summary?.status_counts.draft ?? 0, 'draft')} not yet sent`} icon={<OrderedListOutlined />} />
        <MetricCard label="Awaiting delivery" value={summaryFailed ? '—' : (summary?.awaiting_delivery_count ?? 0).toLocaleString()} note={summaryFailed ? '—' : `${(summary?.overdue_count ?? 0).toLocaleString()} overdue`} icon={<ClockCircleOutlined />} />
        <MetricCard
          label={FIELD.estimatedAmount}
          value={amountCard.value}
          note={amountCard.note}
          icon={<DollarOutlined />}
        />
        <MetricCard label="Vendors" value={summaryFailed ? '—' : (summary?.supplier_count ?? 0).toLocaleString()} note={summaryFailed ? '—' : `${(summary?.line_count ?? 0).toLocaleString()} line items`} icon={<SafetyCertificateOutlined />} />
      </div>

      <section className={styles.surface} aria-label="Requisition register">
        <div className={styles.surfaceHeading}>
          <div><h2 className={styles.surfaceTitle}>Requisition register</h2><p className={styles.surfaceDescription}>Select a requisition to open it.</p></div>
          <Space size={12} wrap>
            <Segmented
              aria-label="Which requisitions"
              value={scope}
              onChange={(val) => {
                setScope(val as 'all' | 'shared');
                setPage(1);
              }}
              options={[
                { label: 'All', value: 'all' },
                { label: 'Shared with me', value: 'shared' },
              ]}
            />
            <span className={styles.count}>{countLabel(totalCount, 'requisition')}</span>
            <ExpandTableButton<IRequisition>
              title="Requisitions"
              columns={columns}
              rows={requisitions}
              rowKey={(record) => record.id}
              loading={isFetching}
              pagination={{
                page,
                pageSize,
                total: totalCount,
                pageSizeOptions: [10, 25, 50, 100],
                onChange: (nextPage, nextSize) => {
                  setPage(nextPage);
                  setPageSize(nextSize);
                },
              }}
              itemLabel="requisition"
              itemPlural="requisitions"
            />
          </Space>
        </div>
        <div className={`${styles.toolbar} ${styles.toolbarStack}`}>
          <div className={styles.toolbarRow}>
            <div className={styles.statusFilter}>
              <Segmented
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val as StatusFilter);
                  setPage(1);
                }}
                options={STATUS_TABS.map((tab) => {
                  const count = statusCount(tab.value);
                  return {
                    value: tab.value,
                    label: (
                      <span className={styles.tabLabel}>
                        <span>{tab.label}</span>
                        {count !== undefined && <span className={styles.tabCount}>{count.toLocaleString()}</span>}
                      </span>
                    ),
                  };
                })}
              />
            </div>
          </div>
          <div className={styles.toolbarRow}>
            <div className={styles.filterSearch}>
              <FullTextSearch
                placeholder="Search by requisition no., vendor, PO #, notes or item..."
                value={search}
                onSearch={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
              />
            </div>
            <DateRangeFilter
              label="Requested"
              value={requestRange}
              onChange={(range) => {
                setRequestRange(range);
                setPage(1);
              }}
            />
            <DateRangeFilter
              label="Required by"
              value={neededRange}
              onChange={(range) => {
                setNeededRange(range);
                setPage(1);
              }}
            />
            {sourceUnits.length > 0 && (
              <Cascader
                prefixCls="lm-ui-select"
                aria-label="Transfers from"
                placeholder="Transfers from…"
                changeOnSelect
                allowClear
                showSearch
                value={sourceUnit}
                style={{ minWidth: 200 }}
                options={sourceUnits.map((unit) => ({
                  value: unit.id,
                  label: unit.name,
                  children: unit.groups.map((group) => ({ value: group.id, label: group.name })),
                }))}
                onChange={(value) => {
                  setSourceUnit(((value ?? []) as number[]).slice(0, 2));
                  setPage(1);
                }}
              />
            )}
            <Checkbox
              className={styles.checkFilter}
              checked={overdueOnly}
              onChange={(event) => {
                setOverdueOnly(event.target.checked);
                setPage(1);
              }}
            >
              Overdue only{summary?.overdue_count ? ` (${summary.overdue_count})` : ''}
            </Checkbox>
          </div>
          {debouncedSearch && (
            <Typography.Text type="secondary" className={styles.filterSummary}>
              Showing search results matching &ldquo;{debouncedSearch}&rdquo;
            </Typography.Text>
          )}
        </div>

        <Table
          rowKey="id"
          columns={stackOnPhone(columns)}
          dataSource={requisitions}
          onRow={(record) => ({
            className: tableStyles.clickableRow,
            tabIndex: 0,
            onClick: () => setSelectedRequisition(record),
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setSelectedRequisition(record);
              }
            },
          })}
          loading={isFetching && requisitions.length > 0}
          pagination={{
            current: page,
            pageSize,
            total: totalCount,
            showSizeChanger: true,
            showTotal: (total, range) => `${range[0]}–${range[1]} of ${countLabel(total, 'requisition')}`,
          }}
          onChange={handleTableChange}
          locale={{
            emptyText: isFetching ? <TableSkeleton columns={7} label="Loading requisitions" /> : loadError ? (
              <TableEmpty
                title="Unable to load the requisitions"
                description={getApiErrorMessage(loadError, 'Check your connection and try again.')}
                action={<Button onClick={() => void refetch()}>Try again</Button>}
              />
            ) : filtered ? (
              <TableEmpty
                title="No matching requisitions"
                description="Try another search, or clear the filters to see every requisition."
                action={<Button onClick={clearFilters}>Clear filters</Button>}
              />
            ) : (
              <TableEmpty
                title="No requisitions yet"
                description="Raise a requisition to request goods for the lab."
                action={(canRequest || transferOnly) ? (
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>
                    {transferOnly ? 'New internal transfer' : 'New requisition'}
                  </Button>
                ) : undefined}
              />
            ),
          }}
          className={`${tableStyles.table} ${tableStyles.stackOnPhone} ${styles.tableWrap}`}
          scroll={{ x: 960 }}
          tableLayout="fixed"
          size="middle"
        />
      </section>

      <CreateRequisitionModal
        transferOnly={transferOnly}
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={setSelectedRequisition}
      />

      <EditRequisitionDraftModal
        open={Boolean(editingRequisition)}
        requisition={editingRequisition}
        onClose={() => setEditingRequisition(null)}
        onSuccess={() => void refetch()}
      />

      <RequisitionDetailDrawer
        open={Boolean(selectedRequisition)}
        requisition={selectedRequisition}
        onClose={() => setSelectedRequisition(null)}
      />

    </div>
  );
};

export default RequisitionsPage;
