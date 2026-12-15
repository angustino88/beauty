import React, { useState } from 'react';
import { Button, Checkbox, Segmented, Space, Table, Typography } from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import {
  ClockCircleOutlined,
  ContainerOutlined,
  InboxOutlined,
  FileDoneOutlined,
  FileSyncOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { MetricCard, WorkspaceHero } from '@/features/finance/components/FinanceWorkspace';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import tableStyles from '@/components/tables/AppTable.module.css';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useGetRequisitionByIdQuery } from '../api';
import { useGetGoodsReceiptRegisterQuery, useGetOutstandingLinesQuery } from '../receivingApi';
import type { GoodsReceiptState, IGoodsReceiptRegisterRow, IOutstandingLine } from '../types';
import { RequisitionDetailDrawer } from '../components/RequisitionDetailDrawer';
import { RefId } from '../components/RefId';
import { MultiDeliveryModal } from '../components/MultiDeliveryModal';
import { ReceiveForRequisition } from '../components/ReceiveForRequisition';

type StateFilter = 'all' | GoodsReceiptState;
type View = 'receipts' | 'awaiting';

const fmtDate = (value: string | null) => (value ? dayjs(value).format('DD MMM YYYY') : '—');

const fmtDateTime = (value: string) => (value ? dayjs(value).format('DD MMM YYYY, HH:mm') : '—');

function lineSummary(row: IGoodsReceiptRegisterRow): string {
  const accepted = row.lines.reduce((sum, line) => sum + line.quantity_accepted, 0);
  const rejected = row.lines.reduce((sum, line) => sum + line.quantity_rejected, 0);
  return rejected ? `${accepted} accepted · ${rejected} rejected` : `${accepted} accepted`;
}

/** Receiving Management: what is still expected, and every goods receipt (GRN) across requisitions. */
export const ReceivingPage: React.FC = () => {
  const [view, setView] = useState<View>('awaiting');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [selected, setSelected] = useState<IOutstandingLine[]>([]);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [receiveId, setReceiveId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [state, setState] = useState<StateFilter>('all');
  const [search, setSearch] = useState('');
  const [openRequisitionId, setOpenRequisitionId] = useState<number | null>(null);
  const q = useDebouncedValue(search, 300).trim();

  const { data, isFetching, refetch } = useGetGoodsReceiptRegisterQuery(
    { page, page_size: pageSize, state: state === 'all' ? undefined : state, q: q || undefined },
    { skip: view !== 'receipts' },
  );
  const outstanding = useGetOutstandingLinesQuery(
    { page, page_size: pageSize, q: q || undefined, overdue: overdueOnly || undefined },
    { skip: view !== 'awaiting' },
  );
  const overdueLines = useGetOutstandingLinesQuery({ page: 1, page_size: 1, overdue: true });
  const awaitingLines = useGetOutstandingLinesQuery({ page: 1, page_size: 1 });
  // Totals for the metric cards: one row per query, the count comes from the pagination.
  const all = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1 });
  const awaiting = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1, state: 'awaiting_signature' });
  const voided = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1, state: 'voided' });
  const { data: openRequisition } = useGetRequisitionByIdQuery(openRequisitionId ?? 0, { skip: openRequisitionId === null });

  const rows = data?.data ?? [];
  const count = data?.count ?? 0;

  const open = (row: IGoodsReceiptRegisterRow) => setOpenRequisitionId(row.requisition.id);
  const outstandingRows = outstanding.data?.data ?? [];
  const outstandingCount = outstanding.data?.count ?? 0;
  const selectedRequisitions = new Set(selected.map((line) => line.requisition.id)).size;

  const outstandingColumns: ColumnsType<IOutstandingLine> = [
    {
      title: 'Requisition',
      key: 'requisition',
      width: 190,
      render: (_, line) => (
        <div>
          <Button type="link" style={{ padding: 0, height: 'auto' }} onClick={() => setOpenRequisitionId(line.requisition.id)}>
            <RefId value={line.requisition.name} />
          </Button>
          <div><Typography.Text type="secondary" style={{ fontSize: 12 }}>{line.supplier || line.channel_label}</Typography.Text></div>
        </div>
      ),
    },
    { title: 'Line', dataIndex: 'description', key: 'description' },
    {
      title: 'Outstanding',
      key: 'outstanding',
      width: 170,
      render: (_, line) => (
        <div>
          <div>{line.quantity_outstanding} {line.unit || 'pcs'}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {line.quantity_accepted} of {line.quantity} received{line.quantity_closed ? ` · ${line.quantity_closed} closed` : ''}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Required date',
      key: 'needed_by_date',
      width: 170,
      render: (_, line) => (
        <Space size={6} wrap>
          <span>{fmtDate(line.needed_by_date)}</span>
          {line.days_late ? <StatusBadge fit tone="danger" label={`${line.days_late} d late`} /> : null}
        </Space>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 140,
      render: (_, line) => <StatusBadge status={line.status} label={line.status_label} />,
    },
    {
      title: '',
      key: 'action',
      width: 110,
      render: (_, line) => (
        <Button size="small" icon={<InboxOutlined />} onClick={() => setReceiveId(line.requisition.id)}>
          Receive
        </Button>
      ),
    },
  ];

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
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void (view === 'receipts' ? refetch() : outstanding.refetch())}
            loading={view === 'receipts' ? isFetching : outstanding.isFetching}
          >
            Refresh
          </Button>
        }
      />

      <div className={styles.metricGrid}>
        <MetricCard label="Lines awaiting delivery" value={(awaitingLines.data?.count ?? 0).toLocaleString()} note={`${(overdueLines.data?.count ?? 0).toLocaleString()} past their required date`} icon={<ClockCircleOutlined />} />
        <MetricCard label="Goods receipts" value={(all.data?.count ?? 0).toLocaleString()} note={`${(voided.data?.count ?? 0).toLocaleString()} voided, kept for the audit trail`} icon={<ContainerOutlined />} />
        <MetricCard label="Awaiting signature" value={(awaiting.data?.count ?? 0).toLocaleString()} note="No signed record uploaded yet" icon={<FileSyncOutlined />} />
        <MetricCard label="Signed" value={Math.max(0, (all.data?.count ?? 0) - (awaiting.data?.count ?? 0) - (voided.data?.count ?? 0)).toLocaleString()} note="Active receipts with a signed record" icon={<FileDoneOutlined />} />
      </div>

      <Segmented<View>
        value={view}
        onChange={(value) => {
          setView(value);
          setPage(1);
        }}
        options={[
          { value: 'awaiting', label: <Space size={6}><ClockCircleOutlined />Awaiting delivery</Space> },
          { value: 'receipts', label: <Space size={6}><ContainerOutlined />Goods receipts</Space> },
        ]}
        style={{ alignSelf: 'flex-start' }}
      />

      {view === 'awaiting' ? (
        <section className={styles.surface} aria-label="Lines awaiting delivery">
          <div className={styles.surfaceHeading}>
            <div>
              <h2 className={styles.surfaceTitle}>Awaiting delivery</h2>
              <p className={styles.surfaceDescription}>
                Ordered lines not yet fully received. Select lines from several requisitions to record one delivery for all of them.
              </p>
            </div>
            <Space wrap>
              {selected.length > 0 && (
                <Button onClick={() => setSelected([])}>Clear selection</Button>
              )}
              <Button type="primary" icon={<InboxOutlined />} disabled={selected.length === 0} onClick={() => setDeliveryOpen(true)}>
                {selected.length === 0
                  ? 'Record one delivery'
                  : `Record one delivery (${selected.length} line${selected.length === 1 ? '' : 's'}, ${selectedRequisitions} requisition${selectedRequisitions === 1 ? '' : 's'})`}
              </Button>
            </Space>
          </div>
          <div className={styles.toolbar}>
            <div className={styles.requisitionFilters}>
              <FullTextSearch
                placeholder="Search by RQN no., supplier or line..."
                value={search}
                onSearch={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
              />
              <Checkbox
                checked={overdueOnly}
                onChange={(event) => {
                  setOverdueOnly(event.target.checked);
                  setPage(1);
                }}
              >
                Overdue only
              </Checkbox>
            </div>
          </div>
          <Table<IOutstandingLine>
            rowKey="id"
            columns={outstandingColumns}
            dataSource={outstandingRows}
            loading={outstanding.isFetching}
            rowSelection={{
              preserveSelectedRowKeys: true,
              selectedRowKeys: selected.map((line) => line.id),
              onChange: (_keys, rows) =>
                // Rows from other pages are kept by antd as undefined; keep our own copies of them.
                setSelected((prev) => {
                  const byId = new Map(prev.map((line) => [line.id, line]));
                  return _keys.map((key) => rows.find((row) => row?.id === key) ?? byId.get(Number(key))).filter((row): row is IOutstandingLine => Boolean(row));
                }),
            }}
            locale={{ emptyText: q || overdueOnly ? 'No outstanding lines match these filters.' : 'Nothing is awaiting delivery.' }}
            pagination={{
              current: page,
              pageSize,
              total: outstandingCount,
              showSizeChanger: true,
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} lines`,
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
      ) : (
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
      )}

      <RequisitionDetailDrawer
        open={openRequisitionId !== null && Boolean(openRequisition)}
        requisition={openRequisition ?? null}
        initialTab="receipts"
        onClose={() => setOpenRequisitionId(null)}
      />
      {receiveId !== null && <ReceiveForRequisition requisitionId={receiveId} onClose={() => setReceiveId(null)} />}
      <MultiDeliveryModal
        open={deliveryOpen}
        lines={selected}
        onClose={() => setDeliveryOpen(false)}
        onRecorded={() => {
          setDeliveryOpen(false);
          setSelected([]);
        }}
      />
    </div>
  );
};

export default ReceivingPage;
