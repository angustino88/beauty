import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import {
  Table,
  Button,
  Space,
  Typography,
  Segmented,
} from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import {
  PlusOutlined,
  ReloadOutlined,
  DollarOutlined,
  EditOutlined,
  ShopOutlined,
  OrderedListOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { MetricCard, WorkspaceHero } from '@/features/finance/components/FinanceWorkspace';
import { formatMoney } from '@/features/finance/components/formatMoney';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import type { IRequisition } from '../types';
import {
  useGetRequisitionsQuery,
} from '../api';
import { CreateRequisitionModal } from '../components/CreateRequisitionModal';
import { EditRequisitionDraftModal } from '../components/EditRequisitionDraftModal';
import { RequisitionDetailDrawer } from '../components/RequisitionDetailDrawer';
import tableStyles from '@/components/tables/AppTable.module.css';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { FIELD } from '../labels';
import { RefId, RefLabeled } from '../components/RefId';

/** Agreed total when recorded, otherwise the sum of the priced lines (the company often quotes later). */
const estimatedAmount = (requisition: IRequisition): number => {
  const total = Number(requisition.total_amount) || 0;
  return total > 0 ? total : Number(requisition.lines_total) || 0;
};
import { requisitionStatusLabel, requisitionStatusTone } from '@/shared/status/statusTone';

const EMPTY_REQUISITIONS: IRequisition[] = [];

export const RequisitionsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'all' | 'shared'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'submitted' | 'ordered' | 'received' | 'cancelled'>('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRequisition, setSelectedRequisition] = useState<IRequisition | null>(null);
  const [editingRequisition, setEditingRequisition] = useState<IRequisition | null>(null);

  const debouncedSearch = useDebouncedValue(search, 300);

  const { data, isFetching, refetch } = useGetRequisitionsQuery({
    page,
    page_size: pageSize,
    shared_with_me: scope === 'shared',
  });

  const rawRequisitions = data?.data ?? EMPTY_REQUISITIONS;
  const totalCount = data?.pagination?.count ?? rawRequisitions.length;

  const kpis = useMemo(() => {
    const totals = rawRequisitions.reduce<Record<string, number>>((acc, p) => {
      acc[p.currency] = (acc[p.currency] ?? 0) + estimatedAmount(p);
      return acc;
    }, {});
    const suppliers = new Set(rawRequisitions.map((p) => p.supplier.trim()).filter(Boolean)).size;
    const totalItems = rawRequisitions.reduce((acc, p) => acc + (p.item_count || 0), 0);
    const draftCount = rawRequisitions.filter((p) => (p.status || '').toLowerCase() === 'draft').length;
    return { totals, suppliers, totalItems, draftCount };
  }, [rawRequisitions]);

  const filteredRequisitions = useMemo(() => {
    let list = rawRequisitions;
    if (statusFilter !== 'all') {
      list = list.filter((p) => (p.status || '').toLowerCase() === statusFilter);
    }
    if (!debouncedSearch) return list;
    const term = debouncedSearch.toLowerCase();
    return list.filter(
      (p) =>
        p.requisition_number.toLowerCase().includes(term) ||
        p.supplier.toLowerCase().includes(term) ||
        p.purchase_order_number.toLowerCase().includes(term) ||
        p.notes?.toLowerCase().includes(term),
    );
  }, [rawRequisitions, statusFilter, debouncedSearch]);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 10);
  };

  const columns: ColumnsType<IRequisition> = [
    {
      title: FIELD.requestNo,
      dataIndex: 'purchase_order_number',
      key: 'purchase_order_number',
      render: (val: string, record: IRequisition) => (
        <div>
          <div className={styles.rowTitle}><RefId value={record.requisition_number} /></div>
          <div className={styles.rowMeta}>
            {val ? (
              <RefLabeled label={(record.channel?.value ?? 'company_procurement') === 'company_procurement' ? 'Company PO' : 'Agreement'} value={val} />
            ) : record.company_request_number ? (
              <RefLabeled label="Company PR" value={record.company_request_number} />
            ) : (
              'No reference yet'
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Vendor / counterparty',
      dataIndex: 'supplier',
      key: 'supplier',
      render: (text: string) => text || <span className={styles.rowMeta}>Chosen by company</span>,
    },
    {
      title: FIELD.requestDate,
      dataIndex: 'request_date',
      key: 'request_date',
      width: 130,
      render: (value: string) => (value ? dayjs(value).format('DD MMM YYYY') : '—'),
    },
    {
      title: FIELD.estimatedAmount,
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'right',
      render: (_val: string, record: IRequisition) => {
        const amount = estimatedAmount(record);
        return amount > 0
          ? <span className={styles.amount}>{formatMoney(amount, record.currency)}</span>
          : <span className={styles.rowMeta}>To be quoted</span>;
      },
    },
    {
      title: 'Items',
      dataIndex: 'item_count',
      key: 'item_count',
      align: 'center',
      width: 90,
      render: (count: number) => <span className={styles.mutedTag}>{count} {count === 1 ? 'item' : 'items'}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: string, record: IRequisition) => {
        return <StatusBadge tone={requisitionStatusTone(status)} label={record.status_label || requisitionStatusLabel(status)} />;
      },
    },
  ];

  return (
    <div className={`${styles.workspace} ${styles.register} ${tableStyles.registerPage}`}>
      <WorkspaceHero
        eyebrow="Procurement / Requisitions"
        title="Requisition Management"
        description="Request goods for the lab, follow each requisition to delivery and confirm what arrived."
        icon={<ShopOutlined />}
        actions={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => void refetch()} loading={isFetching}>
              Refresh
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>
              New requisition
            </Button>
          </Space>
        }
      />

      <div className={styles.metricGrid}>
        <MetricCard label="Requisitions" value={totalCount.toLocaleString()} note="In the register" icon={<OrderedListOutlined />} />
        <MetricCard label="Drafts" value={kpis.draftCount.toLocaleString()} note="Not yet sent to company · current page" icon={<EditOutlined />} accent="#aa7532" tint="#fcf3e6" />
        <MetricCard label={FIELD.estimatedAmount} value={Object.keys(kpis.totals).length === 1 ? formatMoney(Object.values(kpis.totals)[0], Object.keys(kpis.totals)[0]) : Object.keys(kpis.totals).length === 0 ? '—' : 'Multiple currencies'} note="Current page · not currency-converted" icon={<DollarOutlined />} accent="#38789a" tint="#eaf3f8" />
        <MetricCard label="Vendors" value={kpis.suppliers.toLocaleString()} note={`${kpis.totalItems} line items on this page`} icon={<SafetyCertificateOutlined />} accent="#7a668f" tint="#f2eff7" />
      </div>

      <section className={styles.surface} aria-label="Requisition register">
        <div className={styles.surfaceHeading}>
          <div><h2 className={styles.surfaceTitle}>Requisition register</h2><p className={styles.surfaceDescription}>Select a requisition to open it.</p></div>
          <Space size={12}>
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
            <span className={styles.count}>{totalCount.toLocaleString()} requisitions</span>
          </Space>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.requisitionFilters}>
            <div className={styles.statusFilter}>
              <Segmented
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val as 'all' | 'draft' | 'submitted' | 'ordered' | 'received' | 'cancelled');
                  setPage(1);
                }}
                options={[
                  { label: 'All requisitions', value: 'all' },
                  {
                    label: (
                      <Space size={6}>
                        <span>Drafts on this page</span>
                        {kpis.draftCount > 0 && <span>({kpis.draftCount})</span>}
                      </Space>
                    ),
                    value: 'draft',
                  },
                  { label: 'Sent to company', value: 'submitted' },
                  { label: 'Ordered by company', value: 'ordered' },
                  { label: 'Received', value: 'received' },
                  { label: 'Cancelled', value: 'cancelled' },
                ]}
              />
            </div>
            <FullTextSearch
              placeholder="Search by requisition no., vendor, PO # or notes..."
              value={search}
              onSearch={(val) => {
                setSearch(val);
                setPage(1);
              }}
            />
          </div>
          {debouncedSearch && (
            <Typography.Text type="secondary" className={styles.filterSummary}>
              Showing search results matching &ldquo;{debouncedSearch}&rdquo;
            </Typography.Text>
          )}
        </div>

        <Table
          rowKey="id"
          columns={columns}
          dataSource={filteredRequisitions}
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
          loading={isFetching}
          pagination={{
            current: page,
            pageSize,
            total: totalCount,
            showSizeChanger: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} requisitions`,
          }}
          onChange={handleTableChange}
          className={`${tableStyles.table} ${styles.tableWrap}`}
          scroll={{ x: 900 }}
          size="middle"
        />
      </section>

      <CreateRequisitionModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => void refetch()}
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
