import React, { useMemo, useState } from 'react';
import {
  Button,
  Space,
  Typography,
  Select,
} from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { ExpandTableButton } from '@/components/tables/ExpandTableButton';
import type { ColumnsType, TablePaginationConfig } from '@/components/ui/controls';
import {
  PlusOutlined,
  ReloadOutlined,
  DollarOutlined,
  WalletOutlined,
  CalendarOutlined,
  BuildOutlined,
  ApartmentOutlined,
} from '@/shared/icons';
import { MetricCard, WorkspaceHero } from '@/features/finance/components/FinanceWorkspace';
import { DisplayCurrencySwitch, useMoneyDisplay } from '@/shared/currency';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import type { BillingPeriodEnum, ExpenseResourceKind, ExpenseTypeEnum, IExpense } from '../types';
import {
  BILLING_PERIOD_LABELS,
  EXPENSE_RESOURCE_KIND_LABELS,
  EXPENSE_TYPE_LABELS,
} from '../mapper';
import {
  useGetExpenseRoomsQuery,
  useGetFacilityExpensesQuery,
} from '../api';
import { CreateExpenseModal } from '../components/CreateExpenseModal';
import { ExpenseDetailDrawer } from '../components/ExpenseDetailDrawer';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { countLabel } from '@/shared/utils/countLabel';

const EMPTY_EXPENSES: IExpense[] = [];

export const ExpensesPage: React.FC = () => {
  const [selectedResourceKind, setSelectedResourceKind] = useState<ExpenseResourceKind | undefined>(undefined);
  const [selectedRoomId, setSelectedRoomId] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<ExpenseTypeEnum | undefined>(undefined);
  const [periodFilter, setPeriodFilter] = useState<BillingPeriodEnum | undefined>(undefined);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<IExpense | null>(null);

  const debouncedSearch = useDebouncedValue(search, 300);

  const { data: rooms = [], isFetching: roomsLoading } = useGetExpenseRoomsQuery();

  const {
    data: expenseData,
    isFetching: expensesLoading,
    error: expensesError,
    refetch,
  } = useGetFacilityExpensesQuery({
    roomId: selectedRoomId,
    resource_kind: selectedRoomId ? 'room' : selectedResourceKind,
    page,
    page_size: pageSize,
    expense_type: typeFilter,
    billing_period: periodFilter,
  });

  const rawExpenses = expenseData?.data ?? EMPTY_EXPENSES;
  const totalCount = expenseData?.pagination?.count ?? rawExpenses.length;

  const filteredExpenses = useMemo(() => {
    if (!debouncedSearch) return rawExpenses;
    const term = debouncedSearch.toLowerCase();
    return rawExpenses.filter(
      (e) =>
        e.name.toLowerCase().includes(term) ||
        e.resource_name?.toLowerCase().includes(term) ||
        e.supplier?.toLowerCase().includes(term) ||
        e.reference?.toLowerCase().includes(term) ||
        e.notes?.toLowerCase().includes(term),
    );
  }, [rawExpenses, debouncedSearch]);

  const money = useMoneyDisplay();
  const kpis = useMemo(() => {
    const totals = rawExpenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.currency] = (acc[e.currency] ?? 0) + (Number(e.amount) || 0);
      return acc;
    }, {});
    const monthlyTotals = rawExpenses.filter((e) => e.billing_period === 'monthly').reduce<Record<string, number>>((acc, e) => {
      acc[e.currency] = (acc[e.currency] ?? 0) + (Number(e.amount) || 0);
      return acc;
    }, {});
    const activeContracts = rawExpenses.filter((e) => !e.valid_until || new Date(e.valid_until) >= new Date()).length;
    return { totals, monthlyTotals, activeContracts };
  }, [rawExpenses]);

  /** One currency: its total. Several: the total in the display currency if one is picked, else "Multiple currencies". */
  const kpiValue = (byCurrency: Record<string, number>) => {
    const entries = Object.entries(byCurrency);
    if (entries.length === 0) return '—';
    if (entries.length === 1) return money.format(entries[0][1], entries[0][0]);
    const converted = money.total(entries.map(([currency, amount]) => ({ amount, currency })));
    return converted?.complete ? converted.text : 'Multiple currencies';
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 10);
  };

  const columns: ColumnsType<IExpense> = [
    {
      title: 'Expense name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: IExpense) => (
        <Space orientation="vertical" size={2}>
          <span className={styles.rowTitle}>{name}</span>
          {record.reference && (
            <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
              Ref: {record.reference}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Resource',
      dataIndex: 'resource_name',
      key: 'resource_name',
      width: 185,
      render: (_: string | undefined, record: IExpense) => (
        <Space size={6}>
          <span className={styles.mutedTag}>{record.resource_kind_label}</span>
          <span>{record.resource_name || `${record.resource_kind_label} #${record.resource_id}`}</span>
        </Space>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'expense_type',
      key: 'expense_type',
      width: 140,
      render: (_: ExpenseTypeEnum, record: IExpense) => (
        <span className={styles.mutedTag}>{record.expense_type_label}</span>
      ),
    },
    {
      title: 'Cycle',
      dataIndex: 'billing_period',
      key: 'billing_period',
      width: 110,
      render: (_: unknown, record: IExpense) => <span className={styles.mutedTag}>{record.billing_period_label}</span>,
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      width: 130,
      render: (amt: string, record: IExpense) => (
        <span className={styles.amount} title={money.original(Number(amt) || 0, record.currency)}>{money.format(Number(amt) || 0, record.currency)}</span>
      ),
    },
    {
      title: 'Validity',
      key: 'validity',
      width: 180,
      render: (_: unknown, record: IExpense) => (
        <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
          {record.valid_from} → {record.valid_until || 'Ongoing'}
        </Typography.Text>
      ),
    },
    {
      title: 'Supplier',
      dataIndex: 'supplier',
      key: 'supplier',
      render: (sup?: string) => sup || <Typography.Text type="secondary">—</Typography.Text>,
    },
  ];

  return (
    <div className={`${styles.workspace} ${styles.register} ${tableStyles.registerPage}`}>
      <WorkspaceHero
        eyebrow="Finance / Facility operations"
        title="Facility expenses"
        description="Stay ahead of recurring obligations, supplier costs and payment activity across the lab."
        icon={<WalletOutlined />}
        actions={
          <Space wrap>
            <DisplayCurrencySwitch />
            <Button icon={<ReloadOutlined />} onClick={() => void refetch()} loading={expensesLoading}>
              Refresh
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsCreateOpen(true)}
            >
              New Expense
            </Button>
          </Space>
        }
      />

      <div className={styles.metricGrid}>
        <MetricCard label="Expenses" value={expenseData ? totalCount.toLocaleString() : '—'} note="Obligations in the register" icon={<WalletOutlined />} />
        <MetricCard label="Listed commitments" value={kpiValue(kpis.totals)} note="Current page · across billing cycles" icon={<DollarOutlined />} accent="var(--lm-info-fg)" tint="var(--lm-info-bg)" />
        <MetricCard label="Monthly commitments" value={kpiValue(kpis.monthlyTotals)} note="Monthly items on this page" icon={<CalendarOutlined />} accent="var(--lm-primary-fg)" tint="var(--lm-primary-bg)" />
        <MetricCard label="Active agreements" value={expenseData ? kpis.activeContracts.toLocaleString() : '—'} note="Current items on this page" icon={<ApartmentOutlined />} accent="var(--lm-warning-fg)" tint="var(--lm-warning-bg)" />
      </div>

      <section className={styles.surface} aria-label="Facility expense register">
        <div className={styles.surfaceHeading}>
          <div><h2 className={styles.surfaceTitle}>Expense register</h2><p className={styles.surfaceDescription}>Filter by resource type, room, category or billing cycle to find an obligation.</p></div>
          <Space size={12}>
            {expenseData && <span className={styles.count}>{countLabel(totalCount, 'expense')}</span>}
            <ExpandTableButton<IExpense>
              title="Expenses"
              columns={columns}
              rows={filteredExpenses}
              rowKey={(record) => record.id}
              loading={expensesLoading}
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
              itemLabel="expense"
              itemPlural="expenses"
            />
          </Space>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.filters}>
            <div className={styles.filterField}>
              <label htmlFor="expense-resource-kind-filter">Resource type</label>
              <Select
                id="expense-resource-kind-filter"
                style={{ width: 150 }}
                allowClear
                placeholder="All resources"
                value={selectedResourceKind}
                onChange={(val: ExpenseResourceKind | undefined) => {
                  setSelectedResourceKind(val);
                  if (val && val !== 'room') {
                    setSelectedRoomId(undefined);
                  }
                  setPage(1);
                }}
                options={Object.entries(EXPENSE_RESOURCE_KIND_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>

            <div className={styles.filterField}>
              <label htmlFor="expense-room-filter">Facility / room</label>
              <Select
                id="expense-room-filter"
                style={{ width: 210 }}
                loading={roomsLoading}
                allowClear
                value={selectedRoomId}
                onChange={(val) => {
                  setSelectedRoomId(val);
                  if (val) setSelectedResourceKind('room');
                  setPage(1);
                }}
                options={rooms.map((r) => ({
                  label: (
                    <Space>
                      <BuildOutlined />
                      <span>{r.name}</span>
                    </Space>
                  ),
                  value: r.id,
                }))}
                placeholder="All rooms"
              />
            </div>

            <div className={styles.filterField}>
              <label htmlFor="expense-type-filter">Expense type</label>
              <Select
                id="expense-type-filter"
                style={{ width: 160 }}
                allowClear
                placeholder="All types"
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setPage(1);
                }}
                options={Object.entries(EXPENSE_TYPE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>

            <div className={styles.filterField}>
              <label htmlFor="expense-cycle-filter">Billing cycle</label>
              <Select
                id="expense-cycle-filter"
                style={{ width: 150 }}
                allowClear
                placeholder="All cycles"
                value={periodFilter}
                onChange={(val) => {
                  setPeriodFilter(val);
                  setPage(1);
                }}
                options={Object.entries(BILLING_PERIOD_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>

            <div className={`${styles.filterField} ${styles.filterSearch}`}>
              <label>Search expenses</label>
              <FullTextSearch
                value={search}
                onSearch={setSearch}
                placeholder="Search name, resource, supplier, ref..."
              />
            </div>
          </div>

          {search && <Typography.Text className={styles.toolbarMeta}>{filteredExpenses.length} matching on this page</Typography.Text>}
        </div>

        {Boolean(expensesError) && !expensesLoading && rawExpenses.length > 0 && <StaleDataAlert what="the expenses" onRetry={() => void refetch()} />}
        <Table
          rowKey="id"
          columns={stackOnPhone(columns)}
          dataSource={filteredExpenses}
          onRow={(record) => ({
            className: tableStyles.clickableRow,
            tabIndex: 0,
            onClick: () => setSelectedExpense(record),
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setSelectedExpense(record);
              }
            },
          })}
          loading={expensesLoading && filteredExpenses.length > 0}
          locale={{
            emptyText: expensesLoading ? <TableSkeleton columns={6} label="Loading expenses" /> : expensesError && rawExpenses.length === 0 ? (
              <LoadError what="the expenses" error={expensesError} onRetry={() => void refetch()} />
            ) : search || typeFilter || periodFilter || selectedResourceKind || selectedRoomId ? (
              <TableEmpty
                title="No matching expenses"
                description="Try another search, or clear the filters to see every expense."
                action={<Button onClick={() => { setSearch(''); setTypeFilter(undefined); setPeriodFilter(undefined); setSelectedResourceKind(undefined); setSelectedRoomId(undefined); setPage(1); }}>Clear filters</Button>}
              />
            ) : (
              <TableEmpty
                title="No expenses yet"
                description="Record a lab cost, such as a licence, a service contract or a repair."
                action={<Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>New Expense</Button>}
              />
            ),
          }}
          pagination={{
            current: page,
            pageSize,
            total: totalCount,
            showSizeChanger: true,
            showTotal: (total, range) => `${range[0]}–${range[1]} of ${countLabel(total, 'expense')}`,
          }}
          onChange={handleTableChange}
          className={`${tableStyles.table} ${tableStyles.stackOnPhone} ${styles.tableWrap}`}
          scroll={{ x: 910 }}
          size="middle"
        />
      </section>

      <CreateExpenseModal
        open={isCreateOpen}
        rooms={rooms}
        defaultResourceKind={selectedResourceKind ?? 'room'}
        defaultRoomId={selectedRoomId ?? rooms[0]?.id}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => void refetch()}
      />

      <ExpenseDetailDrawer
        open={Boolean(selectedExpense)}
        expense={selectedExpense}
        onClose={() => setSelectedExpense(null)}
      />

    </div>
  );
};

export default ExpensesPage;
