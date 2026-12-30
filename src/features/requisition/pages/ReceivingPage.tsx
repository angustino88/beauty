import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Checkbox, Segmented, Space, Tooltip, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { ExpandTableButton } from '@/components/tables/ExpandTableButton';
import type { ColumnsType, TablePaginationConfig } from '@/components/ui/controls';
import {
  ClockCircleOutlined,
  ContainerOutlined,
  InboxOutlined,
  FileDoneOutlined,
  FileSyncOutlined,
  ReloadOutlined,
} from '@/shared/icons';
import dayjs from 'dayjs';
import { MetricCard, WorkspaceHero } from '@/features/finance/components/FinanceWorkspace';
import receivingStyles from './ReceivingPage.module.css';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { FullTextSearch } from '@/components/inputs/FullTextSearch';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { usePermission } from '@/features/auth/hooks/useCan';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useGetRequisitionByIdQuery, useLazyGetEveryRequisitionItemQuery, useLazyGetRequisitionByIdQuery } from '../api';
import {
  useGetGoodsReceiptRegisterQuery,
  useGetOutstandingLinesQuery,
  useLazyGetOutstandingLinesQuery,
} from '../receivingApi';
import type { GoodsReceiptState, IGoodsReceiptRegisterRow, IOutstandingLine } from '../types';
import { RequisitionDetailDrawer } from '../components/RequisitionDetailDrawer';
import { DocKey } from '@/shared/components/DocKey';
import { countLabel, documentNumber } from '@/shared/utils/countLabel';
import { goodsReceiptLink, requisitionLink } from '../links';
import { isRangeActive, type DayRange } from '@/shared/utils/dateRange';
import { DateRangeFilter } from '@/shared/components/DateRangeFilter';
import { MultiDeliveryModal } from '../components/MultiDeliveryModal';
import { ReceiveForRequisition } from '../components/ReceiveForRequisition';
import { firstLineIds, outstandingLinesOf } from '../outstandingLines';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';

type StateFilter = 'all' | GoodsReceiptState;
type View = 'receipts' | 'awaiting';

const fmtDate = (value: string | null) => (value ? dayjs(value).format('DD MMM YYYY') : '—');

const fmtDateTime = (value: string) => (value ? dayjs(value).format('DD MMM YYYY, HH:mm') : '—');

function lineSummary(row: IGoodsReceiptRegisterRow): string {
  const accepted = row.lines.reduce((sum, line) => sum + line.quantity_accepted, 0);
  const rejected = row.lines.reduce((sum, line) => sum + line.quantity_rejected, 0);
  return rejected ? `${accepted} accepted · ${rejected} rejected` : `${accepted} accepted`;
}

/** A total that has not loaded, or could not, is a dash: a zero would say there is nothing to do. */
const total = (count: number | undefined) => (count === undefined ? '—' : count.toLocaleString());

/** The Receiving page: what is still expected, and every goods receipt (GRN) across requisitions. */
export const ReceivingPage: React.FC = () => {
  const [view, setView] = useState<View>('awaiting');
  const navigate = useNavigate();
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [selected, setSelected] = useState<IOutstandingLine[]>([]);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [receiveId, setReceiveId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [state, setState] = useState<StateFilter>('all');
  const [search, setSearch] = useState('');
  const [receivedRange, setReceivedRange] = useState<DayRange>({});
  const [neededRange, setNeededRange] = useState<DayRange>({});
  const [openRequisitionId, setOpenRequisitionId] = useState<number | null>(null);
  // Administrators read every requisition but receive only where shared: start them on what they can receive.
  const auditsAll = usePermission('procurement.view_all');
  const [receivableOnly, setReceivableOnly] = useState(auditsAll);
  const [preparing, setPreparing] = useState(false);
  const [fetchLines] = useLazyGetOutstandingLinesQuery();
  const [loadRequisition] = useLazyGetRequisitionByIdQuery();
  const [loadItems] = useLazyGetEveryRequisitionItemQuery();
  const [loadingId, setLoadingId] = useState<number | null>(null);
  // A goods receipt link (`/receiving?view=receipts&grn=GRN-…`) shows that receipt, also when the page is open.
  const [params] = useSearchParams();
  const grnParam = params.get('grn') ?? '';
  const viewParam = params.get('view') === 'receipts' || grnParam ? 'receipts' : null;
  const linkKey = `${viewParam ?? ''}|${grnParam}`;
  const [appliedLink, setAppliedLink] = useState('|');
  if (linkKey !== appliedLink) {
    setAppliedLink(linkKey);
    if (viewParam) {
      setView(viewParam);
      setPage(1);
    }
    if (grnParam) {
      setSearch(grnParam);
      setState('all');
      setOpenRequisitionId(null);
    }
  }
  const q = useDebouncedValue(search, 300).trim();
  const receivable = receivableOnly || undefined;

  // The date filters go to the API as half-open windows (ADR 003), so the server pages and counts them.
  const pagedReceipts = useGetGoodsReceiptRegisterQuery(
    {
      page,
      page_size: pageSize,
      state: state === 'all' ? undefined : state,
      q: q || undefined,
      receivable,
      received: isRangeActive(receivedRange) ? receivedRange : undefined,
    },
    { skip: view !== 'receipts' },
  );
  const pagedLines = useGetOutstandingLinesQuery(
    {
      page,
      page_size: pageSize,
      q: q || undefined,
      overdue: overdueOnly || undefined,
      receivable,
      neededBy: isRangeActive(neededRange) ? neededRange : undefined,
    },
    { skip: view !== 'awaiting' },
  );
  const { isFetching, refetch } = pagedReceipts;
  const outstanding = { data: pagedLines.data, isFetching: pagedLines.isFetching, refetch: pagedLines.refetch };
  const overdueLines = useGetOutstandingLinesQuery({ page: 1, page_size: 1, overdue: true, receivable });
  const awaitingLines = useGetOutstandingLinesQuery({ page: 1, page_size: 1, receivable });
  // Totals for the metric cards: one row per query, the count comes from the pagination.
  const all = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1, receivable });
  const awaiting = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1, state: 'awaiting_signature', receivable });
  const voided = useGetGoodsReceiptRegisterQuery({ page: 1, page_size: 1, state: 'voided', receivable });
  const signedCount = all.data && awaiting.data && voided.data
    ? Math.max(0, all.data.count - awaiting.data.count - voided.data.count)
    : undefined;
  const { data: openRequisition } = useGetRequisitionByIdQuery(openRequisitionId ?? 0, { skip: openRequisitionId === null });

  const rows = pagedReceipts.data?.data ?? [];
  const count = pagedReceipts.data?.count ?? 0;

  /**
   * Load what a requisition action needs before showing it, so a requisition that is gone or no longer shared
   * with the caller says so instead of doing nothing.
   */
  const withRequisition = async (requisitionId: number, needsLines: boolean, then: () => void) => {
    setLoadingId(requisitionId);
    try {
      await Promise.all([
        loadRequisition(requisitionId, true).unwrap(),
        ...(needsLines ? [loadItems(requisitionId, true).unwrap()] : []),
      ]);
      then();
    } catch (err) {
      const missing = err && typeof err === 'object' && 'status' in err && (err as { status: unknown }).status === 404;
      notify.error('Unable to open the requisition', {
        description: missing
          ? 'It no longer exists or is no longer shared with you. Refresh the list.'
          : getApiErrorMessage(err, 'Please try again.'),
      });
    } finally {
      setLoadingId(null);
    }
  };
  const openRequisitionById = (requisitionId: number) =>
    void withRequisition(requisitionId, false, () => setOpenRequisitionId(requisitionId));
  const receiveFor = (requisitionId: number) =>
    void withRequisition(requisitionId, true, () => setReceiveId(requisitionId));
  const open = (row: IGoodsReceiptRegisterRow) => openRequisitionById(row.requisition.id);
  const outstandingRows = outstanding.data?.data ?? [];
  const outstandingCount = outstanding.data?.count ?? 0;
  // Selected lines on the page just loaded take its fresh copy (version, outstanding quantity), so a selection
  // never carries a stale ETag from an earlier load; lines on other pages are refreshed before recording.
  const freshById = new Map(outstandingRows.map((line) => [line.id, line]));
  const current = selected.map((line) => freshById.get(line.id) ?? line);
  const selectedRequisitions = new Set(current.map((line) => line.requisition.id)).size;

  /** Select everything still expected on one requisition, also the lines on other pages. */
  const [selectingId, setSelectingId] = useState<number | null>(null);
  const selectRequisition = async (requisitionId: number) => {
    setSelectingId(requisitionId);
    try {
      const lines = (await outstandingLinesOf([requisitionId], (query) => fetchLines(query).unwrap())).filter((line) => line.can_receive);
      setSelected((previous) => [...previous.filter((line) => line.requisition.id !== requisitionId), ...lines]);
    } catch (err) {
      notify.error('Unable to select the lines', { description: getApiErrorMessage(err, 'Please try again.') });
    } finally {
      setSelectingId(null);
    }
  };
  const selectedIn = (requisitionId: number) => current.filter((line) => line.requisition.id === requisitionId).length;
  // The server lists a requisition's lines one after another: its number, dates and actions are shown once per block.
  const blockStarts = firstLineIds(outstandingRows);
  const once = (line: IOutstandingLine, content: React.ReactNode) =>
    blockStarts.has(line.id) ? content : <div className={receivingStyles.repeated}>{content}</div>;

  /** Reload every selected line from the server: current versions and quantities, received lines dropped. */
  const refreshSelection = async (lines: IOutstandingLine[]): Promise<IOutstandingLine[]> => {
    const latestLines = await outstandingLinesOf(lines.map((line) => line.requisition.id), (query) => fetchLines(query).unwrap());
    const fresh = new Map(latestLines.map((line) => [line.id, line]));
    const next = lines.flatMap((line) => {
      const latest = fresh.get(line.id);
      return latest && latest.can_receive ? [latest] : [];
    });
    setSelected(next);
    const dropped = lines.length - next.length;
    if (dropped > 0) {
      notify.warning(`${dropped} selected line${dropped === 1 ? ' was' : 's were'} removed`, {
        description: 'They were received or closed in the meantime, or you can no longer receive them.',
      });
    }
    return next;
  };

  const startDelivery = async () => {
    setPreparing(true);
    try {
      const next = await refreshSelection(current);
      if (next.length > 0) setDeliveryOpen(true);
    } catch (err) {
      notify.error('Unable to load the selected lines', { description: getApiErrorMessage(err, 'Please try again.') });
    } finally {
      setPreparing(false);
    }
  };

  const handleStale = async () => {
    try {
      const next = await refreshSelection(current);
      if (next.length === 0) setDeliveryOpen(false);
    } catch {
      // The warning already shown asks the user to try again; the next attempt refreshes once more.
    }
  };

  const outstandingColumns: ColumnsType<IOutstandingLine> = [
    {
      title: 'Requisition',
      key: 'requisition',
      width: 200,
      render: (_, line) => once(line, (
        <div className={styles.keyCell}>
          <DocKey
            value={documentNumber(line.requisition.name)}
            title="Open requisition"
            to={requisitionLink(line.requisition.id)}
            onClick={() => openRequisitionById(line.requisition.id)}
          />
          {(line.supplier || line.channel_label) && <div className={styles.rowMeta}>{line.supplier || line.channel_label}</div>}
          {line.can_receive && (
            <Button
              size="small"
              type="link"
              className={receivingStyles.selectAll}
              loading={selectingId === line.requisition.id}
              onClick={() =>
                selectedIn(line.requisition.id) > 0
                  ? setSelected((previous) => previous.filter((row) => row.requisition.id !== line.requisition.id))
                  : void selectRequisition(line.requisition.id)
              }
            >
              {selectedIn(line.requisition.id) > 0 ? `Clear ${countLabel(selectedIn(line.requisition.id), 'line')}` : 'Select all its lines'}
            </Button>
          )}
        </div>
      )),
    },
    { title: 'Line', dataIndex: 'description', key: 'description' },
    {
      title: 'Outstanding',
      key: 'outstanding',
      width: 170,
      render: (_, line) => (
        <div>
          <div>{line.quantity_outstanding} {line.unit || 'pcs'}</div>
          <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
            {line.quantity_accepted} of {line.quantity} received{line.quantity_closed ? ` · ${line.quantity_closed} closed` : ''}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Required date',
      key: 'needed_by_date',
      width: 170,
      render: (_, line) => once(line, (
        <Space size={6} wrap>
          <span>{fmtDate(line.needed_by_date)}</span>
          {line.days_late ? <StatusBadge fit tone="danger" label={`${line.days_late} d late`} /> : null}
        </Space>
      )),
    },
    {
      title: 'Status',
      key: 'status',
      width: 180,
      render: (_, line) => once(line, <StatusBadge status={line.status} label={line.status_label} />),
    },
    {
      title: 'Actions',
      key: 'action',
      width: 110,
      render: (_, line) => once(line, (
        <Tooltip title={line.can_receive ? undefined : 'Only the owner, its editors and storekeepers receive this requisition'}>
          <Button
            size="small"
            icon={<InboxOutlined />}
            disabled={!line.can_receive}
            loading={loadingId === line.requisition.id}
            onClick={() => receiveFor(line.requisition.id)}
          >
            Receive
          </Button>
        </Tooltip>
      )),
    },
  ];

  const receivableToggle = (
    <Checkbox
      className={styles.checkFilter}
      checked={receivableOnly}
      onChange={(event) => {
        setReceivableOnly(event.target.checked);
        setPage(1);
      }}
    >
      Only what I can receive
    </Checkbox>
  );

  const columns: ColumnsType<IGoodsReceiptRegisterRow> = [
    {
      title: 'GRN no.',
      key: 'receipt_number',
      width: 190,
      render: (_, row) => (
        <div className={styles.keyCell}>
          <DocKey value={row.receipt_number} voided={row.is_voided} to={goodsReceiptLink(row.receipt_number)} onClick={() => open(row)} />
          <div className={styles.rowMeta}>{fmtDateTime(row.received_at)}</div>
        </div>
      ),
    },
    {
      title: 'Requisition',
      key: 'requisition',
      width: 170,
      render: (_, row) => (
        <DocKey
          value={documentNumber(row.requisition.name)}
          title="Open requisition"
          to={requisitionLink(row.requisition.id)}
          onClick={() => openRequisitionById(row.requisition.id)}
        />
      ),
    },
    {
      title: 'Received by',
      key: 'received_by',
      width: 200,
      render: (_, row) => (
        <div>
          <div>{row.received_by_name || row.recorded_by?.display_name || '—'}</div>
          {row.carrier && <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>via {row.carrier}</Typography.Text>}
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
        title="Receiving"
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
        <MetricCard label="Lines awaiting delivery" value={total(awaitingLines.data?.count)} note={`${total(overdueLines.data?.count)} past their required date`} icon={<ClockCircleOutlined />} />
        <MetricCard label="Goods receipts" value={total(all.data?.count)} note={`${total(voided.data?.count)} voided, kept for the audit trail`} icon={<ContainerOutlined />} />
        <MetricCard label="Awaiting signature" value={total(awaiting.data?.count)} note="No signed record uploaded yet" icon={<FileSyncOutlined />} />
        <MetricCard label="Signed" value={total(signedCount)} note="Active receipts with a signed record" icon={<FileDoneOutlined />} />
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
              <Button type="primary" icon={<InboxOutlined />} disabled={current.length === 0} loading={preparing} onClick={() => void startDelivery()}>
                {current.length === 0
                  ? 'Record one delivery'
                  : `Record one delivery (${current.length} line${current.length === 1 ? '' : 's'}, ${selectedRequisitions} requisition${selectedRequisitions === 1 ? '' : 's'})`}
              </Button>
              <ExpandTableButton<IOutstandingLine>
                title="Lines awaiting delivery"
                columns={outstandingColumns}
                rows={outstandingRows}
                rowKey={(record) => record.id}
                loading={outstanding.isFetching}
                pagination={{
                  page,
                  pageSize,
                  total: outstandingCount,
                  pageSizeOptions: [10, 25, 50, 100],
                  onChange: (nextPage, nextSize) => {
                    setPage(nextPage);
                    setPageSize(nextSize);
                  },
                }}
                itemLabel="line"
                itemPlural="lines"
              />
            </Space>
          </div>
          <div className={styles.toolbar}>
            <div className={styles.toolbarRow}>
              <div className={styles.filterSearch}>
                <FullTextSearch
                  placeholder="Search by RQN no., supplier or line..."
                  value={search}
                  onSearch={(value) => {
                    setSearch(value);
                    setPage(1);
                  }}
                />
              </div>
              <DateRangeFilter
                label="Required by"
                value={neededRange}
                onChange={(range) => {
                  setNeededRange(range);
                  setPage(1);
                }}
              />
              <Checkbox
                className={styles.checkFilter}
                checked={overdueOnly}
                onChange={(event) => {
                  setOverdueOnly(event.target.checked);
                  setPage(1);
                }}
              >
                Overdue only
              </Checkbox>
              {receivableToggle}
            </div>
          </div>
          <Table<IOutstandingLine>
            rowKey="id"
            columns={stackOnPhone(outstandingColumns)}
            dataSource={outstandingRows}
            loading={outstanding.isFetching && outstandingRows.length > 0}
            rowSelection={{
              preserveSelectedRowKeys: true,
              selectedRowKeys: current.map((line) => line.id),
              getCheckboxProps: (line) => ({ disabled: !line.can_receive }),
              onChange: (_keys, rows) =>
                // Rows from other pages are kept by shared as undefined; keep our own copies of them.
                setSelected((prev) => {
                  const byId = new Map(prev.map((line) => [line.id, line]));
                  return _keys.map((key) => rows.find((row) => row?.id === key) ?? byId.get(Number(key))).filter((row): row is IOutstandingLine => Boolean(row));
                }),
            }}
            locale={{ emptyText: outstanding.isFetching ? <TableSkeleton columns={7} label="Loading lines" /> : pagedLines.isError ? (
              <TableEmpty
                title="Unable to load the lines"
                description={getApiErrorMessage(pagedLines.error, 'Check your connection and try again.')}
                action={<Button onClick={() => void pagedLines.refetch()}>Try again</Button>}
              />
            ) : q || overdueOnly || isRangeActive(neededRange) ? (
              <TableEmpty
                title="No matching lines"
                description="No outstanding lines match these filters."
                action={<Button onClick={() => { setSearch(''); setOverdueOnly(false); setNeededRange({}); }}>Clear filters</Button>}
              />
            ) : (
              <TableEmpty title="Nothing awaiting delivery" description="Every ordered line has been received or closed." />
            ) }}
            pagination={{
              current: page,
              pageSize,
              total: outstandingCount,
              showSizeChanger: true,
              showTotal: (total, range) => `${range[0]}–${range[1]} of ${countLabel(total, 'line')}`,
            }}
            onChange={(pagination: TablePaginationConfig) => {
              setPage(pagination.current ?? 1);
              setPageSize(pagination.pageSize ?? 10);
            }}
            rowClassName={(line) => (blockStarts.has(line.id) ? receivingStyles.blockStart : '')}
            className={`${tableStyles.table} ${tableStyles.stackOnPhone} ${styles.tableWrap}`}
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
            <Space size={12}>
              <span className={styles.count}>{countLabel(count, 'receipt')}</span>
              <ExpandTableButton<IGoodsReceiptRegisterRow>
                title="Goods receipt register"
                columns={columns}
                rows={rows}
                rowKey={(record) => record.id}
                loading={isFetching}
                pagination={{
                  page,
                  pageSize,
                  total: count,
                  pageSizeOptions: [10, 25, 50, 100],
                  onChange: (nextPage, nextSize) => {
                    setPage(nextPage);
                    setPageSize(nextSize);
                  },
                }}
                itemLabel="receipt"
                itemPlural="receipts"
              />
            </Space>
          </div>
          <div className={`${styles.toolbar} ${styles.toolbarStack}`}>
            <div className={styles.toolbarRow}>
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
            </div>
            <div className={styles.toolbarRow}>
              <div className={styles.filterSearch}>
                <FullTextSearch
                  placeholder="Search by GRN or RQN no., supplier, delivery note..."
                  value={search}
                  onSearch={(value) => {
                    setSearch(value);
                    setPage(1);
                  }}
                />
              </div>
              <DateRangeFilter
                label="Received"
                value={receivedRange}
                onChange={(range) => {
                  setReceivedRange(range);
                  setPage(1);
                }}
              />
              {receivableToggle}
            </div>
          </div>

          <Table<IGoodsReceiptRegisterRow>
            rowKey="id"
            columns={stackOnPhone(columns)}
            dataSource={rows}
            loading={(isFetching && rows.length > 0) || loadingId !== null}
            onRow={(row) => ({
              className: row.receipt_number === grnParam ? `${tableStyles.clickableRow} ${styles.linkedRow}` : tableStyles.clickableRow,
              tabIndex: 0,
              onClick: () => open(row),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  open(row);
                }
              },
            })}
            locale={{ emptyText: isFetching ? <TableSkeleton columns={6} label="Loading goods receipts" /> : pagedReceipts.isError ? (
              <TableEmpty
                title="Unable to load the goods receipts"
                description={getApiErrorMessage(pagedReceipts.error, 'Check your connection and try again.')}
                action={<Button onClick={() => void refetch()}>Try again</Button>}
              />
            ) : q || state !== 'all' || isRangeActive(receivedRange) ? (
              <TableEmpty
                title="No matching receipts"
                description="No goods receipts match these filters."
                action={<Button onClick={() => { setSearch(''); setState('all'); setReceivedRange({}); }}>Clear filters</Button>}
              />
            ) : (
              <TableEmpty
                title="No goods receipts yet"
                description="Receive goods from a requisition to record one."
                action={<Button onClick={() => navigate('/requisitions')}>Open requisitions</Button>}
              />
            ) }}
            pagination={{
              current: page,
              pageSize,
              total: count,
              showSizeChanger: true,
              showTotal: (total, range) => `${range[0]}–${range[1]} of ${countLabel(total, 'receipt')}`,
            }}
            onChange={(pagination: TablePaginationConfig) => {
              setPage(pagination.current ?? 1);
              setPageSize(pagination.pageSize ?? 10);
            }}
            className={`${tableStyles.table} ${tableStyles.stackOnPhone} ${styles.tableWrap}`}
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
        lines={current}
        onClose={() => setDeliveryOpen(false)}
        onStale={handleStale}
        onRecorded={() => {
          setDeliveryOpen(false);
          setSelected([]);
        }}
      />
    </div>
  );
};

export default ReceivingPage;
