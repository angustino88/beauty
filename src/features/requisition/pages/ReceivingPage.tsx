import React, { useState } from 'react';
import { Button, Segmented, Space, Table, Typography } from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import {
  ContainerOutlined,
  FileDoneOutlined,
  FileSyncOutlined,
  ReloadOutlined,
  StopOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { MetricCard, WorkspaceHero } from '@/features/finance/components/FinanceWorkspace';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import tableStyles from '@/components/tables/AppTable.module.css';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useGetRequisitionByIdQuery } from '../api';
import { useGetGoodsReceiptRegisterQuery } from '../receivingApi';
import type { GoodsReceiptState, IGoodsReceiptRegisterRow } from '../types';
import { RequisitionDetailDrawer } from '../components/RequisitionDetailDrawer';
import { RefId } from '../components/RefId';

type StateFilter = 'all' | GoodsReceiptState;

const fmtDateTime = (value: string) => (value ? dayjs(value).format('DD MMM YYYY, HH:mm') : '—');

function lineSummary(row: IGoodsReceiptRegisterRow): string {
  const accepted = row.lines.reduce((sum, line) => sum + line.quantity_accepted, 0);
  const rejected = row.lines.reduce((sum, line) => sum + line.quantity_rejected, 0);
  return rejected ? `${accepted} accepted · ${rejected} rejected` : `${accepted} accepted`;
}

/** Receiving Management: every goods receipt (GRN) across requisitions, newest delivery first. */
export const ReceivingPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [state, setState] = useState<StateFilter>('all');
  const [search, setSearch] = useState('');
  const [openRequisitionId, setOpenRequisitionId] = useState<number | null>(null);
  const q = useDebouncedValue(search, 300).trim();

  const { data, isFetching, refetch } = useGetGoodsReceiptRegisterQuery({
    page,
    page_size: pageSize,
    state: state === 'all' ? undefined : state,
    q: q || undefined,
  });
  // Totals for the metric cards: one row per query, the count comes from the pagination.
  const all = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1 });
  const awaiting = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1, state: 'awaiting_signature' });
  const voided = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1, state: 'voided' });
  const { data: openRequisition } = useGetRequisitionByIdQuery(openRequisitionId ?? 0, { skip: openRequisitionId === null });

  const rows = data?.data ?? [];
  const count = data?.count ?? 0;

  const open = (row: IGoodsReceiptRegisterRow) => setOpenRequisitionId(row.requisition.id);

  const columns: ColumnsType<IGoodsReceiptRegisterRow> = [
    {
      title: 'GRN no.',
      key: 'receipt_number',
      width: 190,
      render: (_, row) => (
        <div>
          <div className={styles.rowTitle}><RefId value={row.receipt_number} /></div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{fmtDateTime(row.received_at)}</Typography.Text>
        </div>
      ),
    },
    {
      title: 'Requisition',
      key: 'requisition',
      render: (_, row) => row.requisition.name,
    },
    {
      title: 'Received by',
      key: 'received_by',
      width: 200,
      render: (_, row) => (
        <div>
          <div>{row.received_by_name || row.recorded_by?.name || '—'}</div>
          {row.carrier && <Typography.Text type="secondary" style={{ fontSize: 12 }}>via {row.carrier}</Typography.Text>}
        </div>
      ),
    },
    {
      title: 'Delivery note',
      dataIndex: 'delivery_note_number',
      key: 'delivery_note_number',
      width: 150,
      render: (value: string) => value || <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Quantity',
      key: 'lines',
      width: 180,
      render: (_, row) => lineSummary(row),
    },
    {
      title: 'Status',
      key: 'status',
      width: 230,
      render: (_, row) =>
        row.is_voided ? (
          <StatusBadge tone="neutral" label="Voided" title={row.void_reason || undefined} />
        ) : (
          <Space size={6} wrap>
            <StatusBadge fit tone="success" label="Active" />
            {row.signed_record_count > 0
              ? <StatusBadge fit tone="success" label="Signed" />
              : <StatusBadge fit tone="warning" label="Awaiting signature" />}
          </Space>
        ),
    },
  ];

  return (
    <div className={`${styles.workspace} ${styles.register} ${tableStyles.registerPage}`}>
      <WorkspaceHero
        eyebrow="Procurement / Receiving"
        title="Receiving Management"
        description="Every delivery the lab received, with its goods receipt note, quantities and signed record."
        icon={<ContainerOutlined />}
        actions={
          <Button icon={<ReloadOutlined />} onClick={() => void refetch()} loading={isFetching}>
            Refresh
          </Button>
        }
      />

      <div className={styles.metricGrid}>
        <MetricCard label="Goods receipts" value={(all.data?.count ?? 0).toLocaleString()} note="All deliveries recorded" icon={<ContainerOutlined />} />
        <MetricCard label="Awaiting signature" value={(awaiting.data?.count ?? 0).toLocaleString()} note="No signed record uploaded yet" icon={<FileSyncOutlined />} accent="#aa7532" tint="#fcf3e6" />
        <MetricCard label="Signed" value={Math.max(0, (all.data?.count ?? 0) - (awaiting.data?.count ?? 0) - (voided.data?.count ?? 0)).toLocaleString()} note="Active receipts with a signed record" icon={<FileDoneOutlined />} accent="#38789a" tint="#eaf3f8" />
        <MetricCard label="Voided" value={(voided.data?.count ?? 0).toLocaleString()} note="Corrected; kept for the audit trail" icon={<StopOutlined />} accent="#7a668f" tint="#f2eff7" />
      </div>

      <section className={styles.surface} aria-label="Goods receipt register">
        <div className={styles.surfaceHeading}>
          <div>
            <h2 className={styles.surfaceTitle}>Goods receipt register</h2>
            <p className={styles.surfaceDescription}>Select a receipt to open its requisition.</p>
          </div>
          <span className={styles.count}>{count.toLocaleString()} receipts</span>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.requisitionFilters}>
            <div className={styles.statusFilter}>
              <Segmented<StateFilter>
                value={state}
                onChange={(value) => {
                  setState(value);
                  setPage(1);
                }}
                options={[
                  { label: 'All receipts', value: 'all' },
                  { label: 'Awaiting signature', value: 'awaiting_signature' },
                  { label: 'Active', value: 'active' },
                  { label: 'Voided', value: 'voided' },
                ]}
              />
            </div>
            <FullTextSearch
              placeholder="Search by GRN or RQN no., supplier, delivery note..."
              value={search}
              onSearch={(value) => {
                setSearch(value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <Table<IGoodsReceiptRegisterRow>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={isFetching}
          onRow={(row) => ({
            className: tableStyles.clickableRow,
            tabIndex: 0,
            onClick: () => open(row),
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open(row);
              }
            },
          })}
          locale={{ emptyText: q || state !== 'all' ? 'No goods receipts match these filters.' : 'No goods receipts yet. Receive goods from a requisition to record one.' }}
          pagination={{
            current: page,
            pageSize,
            total: count,
            showSizeChanger: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} receipts`,
          }}
          onChange={(pagination: TablePaginationConfig) => {
            setPage(pagination.current ?? 1);
            setPageSize(pagination.pageSize ?? 10);
          }}
          className={`${tableStyles.table} ${styles.tableWrap}`}
          scroll={{ x: 1000 }}
          size="middle"
        />
      </section>

      <RequisitionDetailDrawer
        open={openRequisitionId !== null && Boolean(openRequisition)}
        requisition={openRequisition ?? null}
        initialTab="receipts"
        onClose={() => setOpenRequisitionId(null)}
      />
    </div>
  );
};

export default ReceivingPage;
