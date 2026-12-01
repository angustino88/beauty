import React, { useState } from 'react';
import {
  Drawer,
  Tag,
  Tabs,
  Table,
  Button,
  Space,
  Typography,
  Popconfirm,
  Tooltip,
} from 'antd';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import {
  PlusOutlined,
  DollarOutlined,
  LinkOutlined,
  EditOutlined,
  DeleteOutlined,
  SendOutlined,
  StopOutlined,
  CalculatorOutlined,
  FilePdfOutlined,
  RollbackOutlined,
  ShoppingCartOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import detailStyles from './PurchaseDetail.module.css';
import { formatMoney } from '@/features/finance/components/formatMoney';
import type { IPurchase, IPurchaseItem, IPurchaseTransaction } from '../types';
import { getItemEtag, getPurchaseEtag } from '../mapper';
import { useChangePurchaseStatusMutation, useDownloadPurchaseDocumentMutation } from '../receivingApi';
import { CompanyReferencesModal, type CompanyReferencesMode } from './CompanyReferencesModal';
import { PurchaseReceiptsPanel } from './PurchaseReceiptsPanel';
import { PurchaseDocumentsPanel } from './PurchaseDocumentsPanel';
import { PurchaseAuditTrail } from './PurchaseAuditTrail';
import { RevisePricesModal } from './RevisePricesModal';
import { ReasonModal } from './ReasonModal';
import {
  useDeletePurchaseItemMutation,
  useGetPurchaseByIdQuery,
  useGetPurchaseItemResourcesQuery,
  useGetPurchaseItemsQuery,
  useGetPurchaseTransactionsQuery,
} from '../api';
import { AddPurchaseItemModal } from './AddPurchaseItemModal';
import { EditPurchaseItemModal } from './EditPurchaseItemModal';
import { EditPurchaseDraftModal } from './EditPurchaseDraftModal';
import { AddPurchaseTransactionModal } from './AddPurchaseTransactionModal';
import { AllocateResourceModal } from './AllocateResourceModal';
import { PurchaseLifecycle } from './PurchaseLifecycle';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { purchaseStatusLabel, purchaseStatusTone } from '@/shared/status/statusTone';

const AllocatedResourceCell: React.FC<{
  purchaseItemId: number;
  currency: string;
  onAllocate: () => void;
}> = ({ purchaseItemId, currency, onAllocate }) => {
  const { data, isFetching } = useGetPurchaseItemResourcesQuery({ purchaseItemId });
  const resources = data?.data ?? [];

  if (isFetching) {
    return <Typography.Text type="secondary" style={{ fontSize: 11 }}>Checking...</Typography.Text>;
  }

  if (resources.length === 0) {
    return (
      <Button
        size="small"
        type="dashed"
        icon={<LinkOutlined />}
        onClick={onAllocate}
      >
        Link resource
      </Button>
    );
  }

  return (
    <Space direction="vertical" size={2}>
      {resources.map((r) => (
        <Tag key={r.id} style={{ cursor: 'pointer', padding: '2px 6px', color: 'var(--lm-text-secondary)', background: 'var(--lm-surface-muted)', borderColor: 'var(--lm-border)' }} onClick={onAllocate}>
          <strong>{(r.resource_kind || 'ASSET').toUpperCase()} #{r.resource_id}</strong>
          {r.resource_name ? ` — ${r.resource_name}` : ''}
          {r.acquisition_price ? ` [${currency} ${r.acquisition_price}]` : ''}
        </Tag>
      ))}
      <Button
        size="small"
        type="link"
        icon={<LinkOutlined />}
        onClick={onAllocate}
        style={{ padding: 0, fontSize: 11, height: 'auto' }}
      >
        + Add Allocation
      </Button>
    </Space>
  );
};

const AllocatedResourcesSubTable: React.FC<{ purchaseItemId: number; currency: string }> = ({
  purchaseItemId,
  currency,
}) => {
  const { data, isFetching } = useGetPurchaseItemResourcesQuery({ purchaseItemId });
  const resources = data?.data ?? [];

  if (isFetching) {
    return <Typography.Text type="secondary">Loading allocated resources...</Typography.Text>;
  }
  if (resources.length === 0) {
    return (
      <Typography.Text type="secondary" style={{ fontStyle: 'italic', fontSize: 12 }}>
        No physical hardware allocated to this line item yet. Click "Allocate Resource" to link equipment.
      </Typography.Text>
    );
  }

  return (
    <div style={{ margin: '6px 0', background: 'var(--lm-surface-subtle)', padding: 10, borderRadius: 6, border: '1px solid var(--lm-border-subtle)' }}>
      <Typography.Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
        Allocated Assets ({resources.length}):
      </Typography.Text>
      <Space wrap size={8}>
        {resources.map((r) => (
          <Tag key={r.id} style={{ padding: '4px 8px', color: 'var(--lm-text-secondary)', background: 'var(--lm-surface-muted)', borderColor: 'var(--lm-border)' }}>
            <strong>{(r.resource_kind || 'ASSET').toUpperCase()} #{r.resource_id}</strong>
            {r.resource_name ? ` — ${r.resource_name}` : ''}
            {r.acquisition_price ? ` [Price: ${currency} ${r.acquisition_price}]` : ''}
          </Tag>
        ))}
      </Space>
    </div>
  );
};

interface PurchaseDetailDrawerProps {
  open: boolean;
  purchase: IPurchase | null;
  onClose: () => void;
}

export const PurchaseDetailDrawer: React.FC<PurchaseDetailDrawerProps> = ({
  open,
  purchase,
  onClose,
}) => {
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);
  const [allocatingItem, setAllocatingItem] = useState<IPurchaseItem | null>(null);
  const [editingItem, setEditingItem] = useState<IPurchaseItem | null>(null);
  const [isEditDraftOpen, setIsEditDraftOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isReviseOpen, setIsReviseOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [referencesMode, setReferencesMode] = useState<CompanyReferencesMode | null>(null);
  const [downloadPdf, { isLoading: printingRequest }] = useDownloadPurchaseDocumentMutation();
  const [changeStatus, { isLoading: changingStatus }] = useChangePurchaseStatusMutation();

  const purchaseId = purchase?.id ?? 0;
  const { data: freshPurchase } = useGetPurchaseByIdQuery(purchaseId, { skip: !purchaseId || !open });
  const order = freshPurchase?.id === purchaseId ? freshPurchase : purchase;
  const [deleteItem] = useDeletePurchaseItemMutation();

  const {
    data: itemsData,
    isFetching: itemsLoading,
    refetch: refetchItems,
  } = useGetPurchaseItemsQuery(
    { purchaseId },
    { skip: !purchaseId || !open },
  );

  const {
    data: transactionsData,
    isFetching: transactionsLoading,
    refetch: refetchTransactions,
  } = useGetPurchaseTransactionsQuery(
    { purchaseId },
    { skip: !purchaseId || !open },
  );

  if (!order) return null;

  const items = itemsData?.data ?? [];
  const transactions = transactionsData?.data ?? [];

  const statusLower = (order.status || '').toLowerCase();
  const statusHint = statusLower === 'draft' ? 'In preparation'
    : statusLower === 'ordered' ? 'Awaiting delivery'
    : statusLower === 'received' ? 'Delivery confirmed'
    : statusLower === 'submitted' ? 'Waiting for company procurement'
    : statusLower === 'cancelled' ? 'Request closed' : 'Request status';

  const isDraft = statusLower === 'draft';
  const allowed = new Set((order.allowed_transitions ?? []).map((choice) => choice.value));
  const actionLabel = (value: string, fallback: string) =>
    order.allowed_transitions?.find((choice) => choice.value === value)?.label ?? fallback;
  const isCompanyChannel = (order.channel?.value ?? 'company_procurement') === 'company_procurement';
  const canRevisePrices = ['submitted', 'ordered', 'received'].includes(statusLower);
  const hasCompanyReferences = ['submitted', 'ordered', 'received'].includes(statusLower);
  const requestNumber = `LM-PR-${String(order.id).padStart(5, '0')}`;
  const receiving = order.receiving;

  const handlePrintRequest = async () => {
    try {
      const result = await downloadPdf({ url: `/api/labs/purchases/${order.id}/request-form`, filename: `${requestNumber}.pdf` }).unwrap();
      if (result !== null) throw result;
    } catch (err) {
      notify.error('Unable to generate the request form', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const handleReturnToDraft = async (reason: string) => {
    try {
      await changeStatus({ purchaseId, ifMatch: getPurchaseEtag(order), toStatus: 'draft', reason }).unwrap();
      notify.success('Request returned to draft');
      setIsReturnOpen(false);
    } catch (err) {
      notify.error('Unable to return the request', { description: getApiErrorMessage(err, 'Reload the request and try again.') });
    }
  };

  const handleCancelOrder = async (reason: string) => {
    try {
      await changeStatus({ purchaseId, ifMatch: getPurchaseEtag(order), toStatus: 'cancelled', reason }).unwrap();
      notify.success('Request cancelled');
      setIsCancelOpen(false);
    } catch (err) {
      notify.error('Unable to cancel the order', { description: getApiErrorMessage(err, 'Reload the order and try again.') });
    }
  };

  const handleDeleteItem = async (item: IPurchaseItem) => {
    try {
      await deleteItem({
        purchaseId,
        itemId: item.id,
        ifMatch: getItemEtag(item),
      }).unwrap();
      notify.success('Line item deleted');
      void refetchItems();
    } catch (err: unknown) {
      notify.error('Unable to delete line item', {
        description: getApiErrorMessage(err, 'Please try again.'),
      });
    }
  };

  const agreedTotal = parseFloat(order.total_amount || '0');
  // The header total is often unknown in a request (the company quotes it); fall back to the priced lines.
  const estimatedValue = agreedTotal > 0 ? agreedTotal : parseFloat(order.lines_total || '0');

  const itemColumns = [
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: 210,
      render: (text: string, record: IPurchaseItem) => (
        <Space direction="vertical" size={1}>
          <strong>{text}</strong>
          {record.purpose && (
            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
              Purpose: {record.purpose}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Priority',
      key: 'priority',
      width: 95,
      render: (_: unknown, record: IPurchaseItem) => {
        if (!record.priority_name && !record.priority_code) return <Typography.Text type="secondary">—</Typography.Text>;
        const code = (record.priority_code || '').toLowerCase();
        let color = 'default';
        if (code === 'critical') color = 'error';
        else if (code === 'high') color = 'warning';
        else if (code === 'medium') color = 'processing';
        else if (code === 'low') color = 'success';
        return <Tag color={color}>{record.priority_name || record.priority_code}</Tag>;
      },
    },
    {
      title: 'Qty',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 90,
      render: (qty: number, record: IPurchaseItem) => `${qty} ${record.unit || 'pcs'}`,
    },
    {
      title: 'Unit price',
      dataIndex: 'unit_price',
      key: 'unit_price',
      width: 115,
      align: 'right' as const,
      render: (val: string) => formatMoney(Number(val) || 0, order.currency),
    },
    {
      title: 'Line Total',
      key: 'line_total',
      width: 120,
      align: 'right' as const,
      render: (_: unknown, record: IPurchaseItem) => {
        const lineVal = record.line_value
          ? parseFloat(record.line_value)
          : record.quantity * parseFloat(record.unit_price || '0');
        return <span className={styles.amount}>{formatMoney(lineVal, order.currency)}</span>;
      },
    },
    {
      title: 'Received',
      key: 'received',
      width: 110,
      render: (_: unknown, record: IPurchaseItem) => {
        const accepted = record.quantity_accepted ?? 0;
        const color = accepted >= record.quantity ? 'success' : accepted > 0 ? 'processing' : 'default';
        return (
          <Tooltip title={record.quantity_rejected ? `${record.quantity_rejected} rejected` : undefined}>
            <Tag color={color}>{accepted} / {record.quantity}</Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'Linked assets',
      key: 'linked_resource',
      width: 180,
      render: (_: unknown, record: IPurchaseItem) => (
        <AllocatedResourceCell
          purchaseItemId={record.id}
          currency={order.currency}
          onAllocate={() => setAllocatingItem(record)}
        />
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 90,
      align: 'center' as const,
      render: (_: unknown, record: IPurchaseItem) => (
        <Space size={4}>
          <Tooltip title={isDraft ? 'Edit line item' : 'Only draft lines can be edited'}>
            <Button
              size="small"
              disabled={!isDraft}
              icon={<EditOutlined />}
              aria-label={`Edit ${record.description}`}
              onClick={() => setEditingItem(record)}
            />
          </Tooltip>
          <Popconfirm
            title="Delete this line item?"
            description="It is removed from the order. This cannot be undone."
            onConfirm={() => handleDeleteItem(record)}
            okText="Delete"
            okButtonProps={{ danger: true }}
            disabled={!isDraft}
          >
            <Tooltip title={isDraft ? 'Delete line item' : 'Only draft lines can be removed'}>
              <Button size="small" danger disabled={!isDraft} icon={<DeleteOutlined />} aria-label={`Delete ${record.description}`} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const transactionColumns = [
    {
      title: 'Type',
      dataIndex: 'transaction_type',
      key: 'transaction_type',
      width: 100,
      render: (type: string) => (
        <Tag color={type === 'refund' ? 'warning' : 'success'}>
          {type ? type.toUpperCase() : 'PAYMENT'}
        </Tag>
      ),
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: string, record: IPurchaseTransaction) => (
        <strong style={{ color: record.transaction_type === 'refund' ? 'var(--lm-warning-fg)' : 'var(--lm-success-fg)' }}>
          {record.transaction_type === 'refund' ? '-' : '+'} {order.currency}{' '}
          {parseFloat(amount || '0').toFixed(2)}
        </strong>
      ),
    },
    {
      title: 'Settled Date',
      dataIndex: 'settled_at',
      key: 'settled_at',
      render: (val: string) => (val ? dayjs(val).format('YYYY-MM-DD HH:mm') : '—'),
    },
    {
      title: 'Reference',
      dataIndex: 'reference',
      key: 'reference',
      render: (ref?: string) => ref || <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Notes',
      dataIndex: 'notes',
      key: 'notes',
      render: (notes?: string) => notes || <Typography.Text type="secondary">—</Typography.Text>,
    },
  ];

  return (
    <>
      <Drawer
        title={
          <div className={detailStyles.header}>
            <small>Purchase request</small>
            <strong>{requestNumber}</strong>
          </div>
        }
        className={detailStyles.drawer}
        placement="right"
        width="min(920px, 100vw)"
        open={open}
        onClose={onClose}
      >
        <div className={detailStyles.body}>
        <div className={detailStyles.identity}>
          <div>
            <h2 className={detailStyles.supplier}>{order.supplier || (isCompanyChannel ? 'Vendor chosen by company' : `${order.counterparty_label ?? 'Counterparty'} not recorded`)}</h2>
            <div className={detailStyles.subtitle}>Request {requestNumber} · {order.purchase_date ? dayjs(order.purchase_date).format('DD MMM YYYY') : 'No request date'}</div>
          </div>
          <div className={detailStyles.actions}>
            {isDraft && <Button icon={<EditOutlined />} onClick={() => setIsEditDraftOpen(true)}>Edit details</Button>}
            <Button icon={<FilePdfOutlined />} loading={printingRequest} onClick={() => void handlePrintRequest()}>Request form</Button>
            {allowed.has('submitted') && (
              <Button type="primary" icon={<SendOutlined />} onClick={() => setReferencesMode('submit')}>{actionLabel('submitted', 'Send to company')}</Button>
            )}
            {allowed.has('ordered') && (
              <Button type="primary" icon={<ShoppingCartOutlined />} onClick={() => setReferencesMode('ordered')}>{actionLabel('ordered', 'Ordered')}</Button>
            )}
            {allowed.has('draft') && <Button icon={<RollbackOutlined />} onClick={() => setIsReturnOpen(true)}>Returned by company</Button>}
            {hasCompanyReferences && <Button icon={<TagsOutlined />} onClick={() => setReferencesMode('references')}>{isCompanyChannel ? 'Company references' : 'References'}</Button>}
            {canRevisePrices && <Button icon={<CalculatorOutlined />} onClick={() => setIsReviseOpen(true)}>Revise prices</Button>}
            {allowed.has('cancelled') && <Button danger icon={<StopOutlined />} loading={changingStatus} onClick={() => setIsCancelOpen(true)}>Cancel request</Button>}
          </div>
        </div>
        <div className={detailStyles.statusBar}>
          <div className={detailStyles.statusCopy}>
            <StatusBadge tone={purchaseStatusTone(order.status)} label={order.status_label || purchaseStatusLabel(order.status)} />
            <span className={detailStyles.statusHint}>{statusHint}</span>
            {receiving && statusLower !== 'draft' && (
              <Tag color={receiving.outstanding_quantity === 0 ? 'success' : 'processing'}>
                Received {receiving.accepted_quantity}/{receiving.ordered_quantity} units
                {receiving.rejected_quantity ? ` · ${receiving.rejected_quantity} rejected` : ''}
              </Tag>
            )}
            {isDraft && (order.commit_evidence?.length ?? 0) > 0 && (
              <Tooltip title="Attach one of these documents (Documents tab) before leaving draft.">
                <Tag color="processing">Needs: {order.commit_evidence?.map((c) => c.label).join(' / ')}</Tag>
              </Tooltip>
            )}
            {receiving && receiving.pricing_status !== 'priced' && (
              <Tooltip title="A unit price of 0.00 means the price is not known yet. Use “Revise prices” when the invoice arrives.">
                <Tag color="warning">{receiving.pricing_status_label}</Tag>
              </Tooltip>
            )}
          </div>
        </div>
        <PurchaseLifecycle status={order.status || ''} stages={order.lifecycle} />
        <section className={detailStyles.moneyGrid} aria-label="Request summary">
          <div className={detailStyles.money}>
            <label>Estimated value</label>
            <strong>{formatMoney(estimatedValue, order.currency)}</strong>
            <small>{receiving?.pricing_status === 'priced' ? 'Sum of line estimates' : `Sum of priced lines · ${receiving?.pricing_status_label ?? 'some prices unknown'}`}</small>
          </div>
          <div className={detailStyles.money}>
            <label>Received</label>
            <strong>{receiving ? `${receiving.accepted_quantity} / ${receiving.ordered_quantity}` : '—'}</strong>
            <small>{receiving ? `Accepted units · ${receiving.rejected_quantity} rejected · ${receiving.allocated_quantity} registered as assets` : 'Units accepted on goods receipts'}</small>
          </div>
          <div className={detailStyles.money}>
            <label>Evidence</label>
            <strong>{receiving ? `${receiving.active_document_count} docs` : '—'}</strong>
            <small>{receiving ? `${receiving.active_receipt_count} active goods receipt(s)` : 'Documents attached'}</small>
          </div>
        </section>
        <section className={detailStyles.panel} aria-label="Order information">
          <div className={detailStyles.panelHeading}><h3>Request information</h3>{isDraft && <Button type="text" size="small" icon={<EditOutlined />} onClick={() => setIsEditDraftOpen(true)}>Edit</Button>}</div>
          <dl className={detailStyles.metadata}>
            <div><dt>Sourcing channel</dt><dd>{order.channel?.label ?? 'Company procurement'}</dd></div>
            <div><dt>Lab request no.</dt><dd>{requestNumber}</dd></div>
            {order.loan_return_date && <div><dt>Return by</dt><dd>{dayjs(order.loan_return_date).format('DD MMM YYYY')}</dd></div>}
            {isCompanyChannel && <div><dt>Company request no.</dt><dd>{order.company_request_number || '—'}</dd></div>}
            <div><dt>{isCompanyChannel ? 'Company PO no.' : 'PO / agreement no.'}</dt><dd>{order.purchase_order_number || (isCompanyChannel ? 'Not reported yet' : '—')}</dd></div>
            <div><dt>Request date</dt><dd>{order.purchase_date ? dayjs(order.purchase_date).format('DD MMM YYYY') : '—'}</dd></div>
            <div><dt>Needed by</dt><dd>{order.needed_by_date ? dayjs(order.needed_by_date).format('DD MMM YYYY') : '—'}</dd></div>
{isCompanyChannel && (            <div><dt>Sent to company</dt><dd>{order.submitted_at ? dayjs(order.submitted_at).format('DD MMM YYYY HH:mm') : '—'}</dd></div>)}
            <div><dt>Currency</dt><dd>{order.currency}</dd></div>
            <div><dt>Line items</dt><dd>{order.item_count}</dd></div>
            <div><dt>Created</dt><dd>{order.created_at ? dayjs(order.created_at).format('DD MMM YYYY') : '—'}</dd></div>
            <div><dt>Last updated</dt><dd>{order.updated_at ? dayjs(order.updated_at).format('DD MMM YYYY') : '—'}</dd></div>
          </dl>
          {order.notes && <div className={detailStyles.notes}><label>Procurement notes</label><p>{order.notes}</p></div>}
        </section>
        <section className={detailStyles.panel} aria-label="Order line items and payments">
        <Tabs
          key={order.id}
          className={detailStyles.tabs}
          defaultActiveKey="items"
          items={[
            {
              key: 'items',
              label: `Line items (${itemsData?.pagination?.count ?? items.length})`,
              children: (
                <div>
                  <div className={detailStyles.tableToolbar}>
                    <p>{isDraft ? 'Requested items with purpose, quantity and estimated price. Every line needs a purpose before sending.' : 'Lines are locked once sent to the company. Assets can be linked to received units.'}</p>
                    {isDraft && (
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => setIsAddItemOpen(true)}
                      >
                        Add Line Item
                      </Button>
                    )}
                  </div>
                  <Table
                    rowKey="id"
                    columns={itemColumns}
                    dataSource={items}
                    loading={itemsLoading}
                    locale={{ emptyText: <div className={detailStyles.empty}><strong>No line items yet</strong><p>Add the first item to start recording quantities, prices and assets.</p></div> }}
                    pagination={false}
                    size="small"
                    className={styles.detailTable}
                    scroll={{ x: 960 }}
                    expandable={{
                      expandedRowRender: (record) => (
                        <AllocatedResourcesSubTable
                          purchaseItemId={record.id}
                          currency={order.currency}
                        />
                      ),
                      defaultExpandAllRows: false,
                    }}
                  />
                </div>
              ),
            },
            {
              key: 'receipts',
              label: `Goods receipts${receiving?.active_receipt_count ? ` (${receiving.active_receipt_count})` : ''}`,
              children: (
                <PurchaseReceiptsPanel
                  purchaseId={order.id}
                  status={statusLower}
                  ifMatch={getPurchaseEtag(order)}
                  items={items}
                />
              ),
            },
            {
              key: 'documents',
              label: `Documents${receiving?.active_document_count ? ` (${receiving.active_document_count})` : ''}`,
              children: <PurchaseDocumentsPanel purchaseId={order.id} />,
            },
            {
              key: 'transactions',
              label: `Payments (${transactionsData?.pagination?.count ?? transactions.length})`,
              children: (
                <div>
                  <div className={detailStyles.tableToolbar}>
                    <p>Payment and refund records for this order.</p>
                    <Button
                      type="primary"
                      icon={<DollarOutlined />}
                      onClick={() => setIsAddTransactionOpen(true)}
                    >
                      Record Payment / Refund
                    </Button>
                  </div>
                  <Table
                    rowKey="id"
                    columns={transactionColumns}
                    dataSource={transactions}
                    loading={transactionsLoading}
                    locale={{ emptyText: <div className={detailStyles.empty}><strong>No payments recorded</strong><p>Record a payment or refund to track settlement for this order.</p></div> }}
                    pagination={false}
                    size="small"
                    className={styles.detailTable}
                    scroll={{ x: 700 }}
                  />
                </div>
              ),
            },
            {
              key: 'audit',
              label: 'Audit trail',
              children: <PurchaseAuditTrail purchaseId={order.id} />,
            },
          ]}
        />
        </section>
        </div>
      </Drawer>

      <AddPurchaseItemModal
        open={isAddItemOpen}
        purchaseId={order.id}
        currency={order.currency}
        onClose={() => setIsAddItemOpen(false)}
        onSuccess={() => void refetchItems()}
      />

      <AddPurchaseTransactionModal
        open={isAddTransactionOpen}
        purchaseId={order.id}
        currency={order.currency}
        onClose={() => setIsAddTransactionOpen(false)}
        onSuccess={() => void refetchTransactions()}
      />

      <AllocateResourceModal
        open={Boolean(allocatingItem)}
        purchaseItemId={allocatingItem?.id ?? 0}
        itemDescription={allocatingItem?.description ?? ''}
        defaultAcquisitionPrice={allocatingItem?.unit_price}
        currency={order.currency}
        onClose={() => setAllocatingItem(null)}
        onSuccess={() => void refetchItems()}
      />

      <EditPurchaseItemModal
        open={Boolean(editingItem)}
        purchaseId={order.id}
        item={editingItem}
        currency={order.currency}
        onClose={() => setEditingItem(null)}
        onSuccess={() => void refetchItems()}
      />

      <RevisePricesModal
        open={isReviseOpen}
        purchase={order}
        items={items}
        onClose={() => setIsReviseOpen(false)}
      />

      {referencesMode && (
        <CompanyReferencesModal open mode={referencesMode} purchase={order} onClose={() => setReferencesMode(null)} />
      )}

      <ReasonModal
        open={isReturnOpen}
        title="Request returned by the company"
        description="The request goes back to draft so the lab can change it and send it again."
        confirmLabel="Return to draft"
        danger={false}
        loading={changingStatus}
        onCancel={() => setIsReturnOpen(false)}
        onConfirm={handleReturnToDraft}
      />

      <ReasonModal
        open={isCancelOpen}
        title="Cancel this request"
        description="Cancellation is final. The order and its history stay on record."
        confirmLabel="Cancel order"
        loading={changingStatus}
        onCancel={() => setIsCancelOpen(false)}
        onConfirm={handleCancelOrder}
      />

      <EditPurchaseDraftModal
        open={isEditDraftOpen}
        purchase={order}
        onClose={() => setIsEditDraftOpen(false)}
        onSuccess={() => {
          void refetchItems();
          void refetchTransactions();
        }}
      />
    </>
  );
};
