import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Alert,
  Avatar,
  Drawer,
  Modal,
  Tag,
  Tabs,
  Table,
  Button,
  Space,
  Typography,
  Popconfirm,
  Segmented,
  Tooltip,
} from 'antd';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import {
  PlusOutlined,
  DollarOutlined,
  LinkOutlined,
  EditOutlined,
  DeleteOutlined,
  UnorderedListOutlined,
  InboxOutlined,
  PaperClipOutlined,
  WalletOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import { reviewLines } from '../review';
import { Discussion } from './Discussion';
import { DraftReview } from './DraftReview';
import dayjs from 'dayjs';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import detailStyles from './RequisitionDetail.module.css';
import type { IRequisition, IRequisitionItem, IRequisitionTransaction } from '../types';
import { getItemEtag, getRequisitionEtag } from '../mapper';
import {
  useChangeRequisitionStatusMutation,
  useCloseRemainingQuantityMutation,
  useDecideRequisitionApprovalMutation,
  useDownloadRequisitionDocumentMutation,
  useGetRequisitionDocumentsQuery,
  useReleaseResourceAllocationMutation,
  useRequestRequisitionApprovalMutation,
} from '../receivingApi';
import { LoanReturnModal } from './LoanReturnModal';
import { AmendOrderModal } from './AmendOrderModal';
import { RequestApprovalModal } from './RequestApprovalModal';
import { CompanyReferencesModal, type CompanyReferencesMode } from './CompanyReferencesModal';
import { GoodsReceiptsPanel } from './GoodsReceiptsPanel';
import { RequisitionDocumentsPanel } from './RequisitionDocumentsPanel';
import { RequisitionAuditTrail } from './RequisitionAuditTrail';
import { RevisePricesModal } from './RevisePricesModal';
import { ReasonModal } from './ReasonModal';
import { RequisitionObjectHeader } from './RequisitionObjectHeader';
import { FIELD, referenceLabel } from '../labels';
import { RefId } from './RefId';
import { ReceiveGoodsModal } from './ReceiveGoodsModal';
import { UploadRequisitionDocumentModal } from './RequisitionDocumentsPanel';
import type { RequisitionDocumentType } from '../types';
import {
  requisitionApi,
  useDeleteRequisitionItemMutation,
  useGetAllRequisitionLinesQuery,
  useGetRequisitionLineCellChangesQuery,
  useGetRequisitionByIdQuery,
  useGetRequisitionPrioritiesQuery,
  useGetRequisitionItemResourcesQuery,
  useGetRequisitionItemsQuery,
  useGetRequisitionTransactionsQuery,
  useLazyGetAllRequisitionLinesQuery,
} from '../api';
import { AddRequisitionItemModal } from './AddRequisitionItemModal';
import { EditRequisitionItemModal } from './EditRequisitionItemModal';
import { EditRequisitionDraftModal } from './EditRequisitionDraftModal';
import { AddRequisitionTransactionModal } from './AddRequisitionTransactionModal';
import { AllocateResourceModal } from './AllocateResourceModal';
import { ShareRequisitionModal } from './ShareRequisitionModal';
import { useRequisitionLive, type EditingCell } from '../hooks/useRequisitionLive';
import { RequisitionSheet } from './RequisitionSheet';
import { initials, userColor } from '../sheet';
import { downloadRequisitionWorkbook } from '../workbook';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { StatusTone } from '@/shared/status/statusTone';

interface ReleaseTarget {
  requisitionItemId: number;
  allocationId: number;
  label: string;
}

const resourceLabel = (r: { resource_kind?: string; resource_id: number; resource_name?: string }) =>
  `${(r.resource_kind || 'asset').toUpperCase()} #${r.resource_id}${r.resource_name ? ` — ${r.resource_name}` : ''}`;

const AllocatedResourceCell: React.FC<{
  requisitionItemId: number;
  currency: string;
  onAllocate: () => void;
  onRelease: (target: ReleaseTarget) => void;
  /** Linking and unlinking assets changes the requisition: the owner and editors only. */
  canChange: boolean;
}> = ({ requisitionItemId, currency, onAllocate, onRelease, canChange }) => {
  const { data, isFetching } = useGetRequisitionItemResourcesQuery({ requisitionItemId });
  const resources = data?.data ?? [];

  if (isFetching) {
    return <Typography.Text type="secondary" style={{ fontSize: 11 }}>Checking...</Typography.Text>;
  }

  if (resources.length === 0) {
    if (!canChange) return <span className={detailStyles.unsetCell}>None linked</span>;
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
        <Tag
          key={r.id}
          closable={canChange}
          closeIcon={<Tooltip title="Remove this link"><span aria-label={`Remove ${resourceLabel(r)}`}>×</span></Tooltip>}
          onClose={(event) => {
            event.preventDefault();
            onRelease({ requisitionItemId, allocationId: r.id, label: resourceLabel(r) });
          }}
          style={{ cursor: 'pointer', padding: '2px 6px', color: 'var(--lm-text-secondary)', background: 'var(--lm-surface-muted)', borderColor: 'var(--lm-border)' }}
          onClick={canChange ? onAllocate : undefined}
        >
          <strong>{(r.resource_kind || 'ASSET').toUpperCase()} #{r.resource_id}</strong>
          {r.resource_name ? ` — ${r.resource_name}` : ''}
          {r.acquisition_price ? ` [${currency} ${r.acquisition_price}]` : ''}
        </Tag>
      ))}
      {canChange && <Button
        size="small"
        type="link"
        icon={<LinkOutlined />}
        onClick={onAllocate}
        style={{ padding: 0, fontSize: 11, height: 'auto' }}
      >
        + Add Allocation
      </Button>}
    </Space>
  );
};

const AllocatedResourcesSubTable: React.FC<{
  requisitionItemId: number;
  currency: string;
  onRelease: (target: ReleaseTarget) => void;
}> = ({ requisitionItemId, currency, onRelease }) => {
  const { data, isFetching } = useGetRequisitionItemResourcesQuery({ requisitionItemId });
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
          <Tag
            key={r.id}
            closable
            onClose={(event) => {
              event.preventDefault();
              onRelease({ requisitionItemId, allocationId: r.id, label: resourceLabel(r) });
            }}
            style={{ padding: '4px 8px', color: 'var(--lm-text-secondary)', background: 'var(--lm-surface-muted)', borderColor: 'var(--lm-border)' }}
          >
            <strong>{(r.resource_kind || 'ASSET').toUpperCase()} #{r.resource_id}</strong>
            {r.resource_name ? ` — ${r.resource_name}` : ''}
            {r.acquisition_price ? ` [Price: ${currency} ${r.acquisition_price}]` : ''}
          </Tag>
        ))}
      </Space>
    </div>
  );
};

interface RequisitionDetailDrawerProps {
  open: boolean;
  requisition: IRequisition | null;
  onClose: () => void;
  /** Tab to show first (default: line items); Receiving Management opens the goods receipts. */
  initialTab?: 'items' | 'receipts' | 'documents' | 'transactions' | 'audit';
}

export const RequisitionDetailDrawer: React.FC<RequisitionDetailDrawerProps> = ({
  open,
  requisition,
  onClose,
  initialTab = 'items',
}) => {
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);
  const [allocatingItem, setAllocatingItem] = useState<IRequisitionItem | null>(null);
  const [editingItem, setEditingItem] = useState<IRequisitionItem | null>(null);
  const [isEditDraftOpen, setIsEditDraftOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isReviseOpen, setIsReviseOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [referencesMode, setReferencesMode] = useState<CompanyReferencesMode | null>(null);
  const [evidenceType, setEvidenceType] = useState<RequisitionDocumentType | null>(null);
  const [isReceiveOpen, setIsReceiveOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isCloseRemainingOpen, setIsCloseRemainingOpen] = useState(false);
  const [isLoanReturnOpen, setIsLoanReturnOpen] = useState(false);
  const [isAmendOpen, setIsAmendOpen] = useState(false);
  const [isApprovalOpen, setIsApprovalOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [releasing, setReleasing] = useState<ReleaseTarget | null>(null);
  const [closeRemaining, { isLoading: closingRemaining }] = useCloseRemainingQuantityMutation();
  const [requestApproval, { isLoading: requestingApproval }] = useRequestRequisitionApprovalMutation();
  const [decideApproval, { isLoading: decidingApproval }] = useDecideRequisitionApprovalMutation();
  const [releaseAllocation, { isLoading: releasingAllocation }] = useReleaseResourceAllocationMutation();
  const [exporting, setExporting] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [warning, setWarning] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState<IRequisition | null>(null);
  const [linesView, setLinesView] = useState<'sheet' | 'table'>('sheet');
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const dispatch = useDispatch();
  const { id: currentUserId } = useAuthState();
  const [loadAllLines] = useLazyGetAllRequisitionLinesQuery();
  const [downloadPdf, { isLoading: printingRequest }] = useDownloadRequisitionDocumentMutation();
  const { currentData: documents = [] } = useGetRequisitionDocumentsQuery(requisition?.id ?? 0, { skip: !requisition?.id || !open });
  const [changeStatus, { isLoading: changingStatus }] = useChangeRequisitionStatusMutation();

  const requisitionId = requisition?.id ?? 0;
  const { data: freshRequisition, refetch: refetchRequisition, isFetching: headerLoading, isError: headerError } = useGetRequisitionByIdQuery(requisitionId, {
    skip: !requisitionId || !open,
  });
  const order = freshRequisition?.id === requisitionId ? freshRequisition : requisition;
  const [deleteItem] = useDeleteRequisitionItemMutation();

  const {
    currentData: itemsData,
    isFetching: itemsLoading,
    refetch: refetchItems,
  } = useGetRequisitionItemsQuery(
    { requisitionId },
    { skip: !requisitionId || !open },
  );

  const {
    currentData: transactionsData,
    isFetching: transactionsLoading,
    refetch: refetchTransactions,
  } = useGetRequisitionTransactionsQuery(
    { requisitionId },
    { skip: !requisitionId || !open },
  );

  const draftNow = (order?.status || '').toLowerCase() === 'draft';
  const showSheet = draftNow && linesView === 'sheet';
  const expanded = showSheet && expandedId === requisitionId;
  const {
    currentData: sheetLines = [],
    isFetching: sheetLoading,
    isSuccess: sheetLoaded,
  } = useGetAllRequisitionLinesQuery(requisitionId, {
    skip: !requisitionId || !open || !draftNow,
  });
  const { data: cellChanges = [] } = useGetRequisitionLineCellChangesQuery(requisitionId, {
    skip: !requisitionId || !open || !showSheet,
  });
  const { data: priorities = [] } = useGetRequisitionPrioritiesQuery(undefined, { skip: !open || !showSheet });

  // Someone else saved: reload the header and lines (open forms and the cell being edited keep their own values).
  const live = useRequisitionLive({
    requisitionId,
    open,
    loadedVersion: freshRequisition?.version,
    currentUserId,
    editing: showSheet ? editingCell : null,
    onRemoteChange: () => {
      dispatch(
        requisitionApi.util.invalidateTags([
          { type: 'Requisition', id: requisitionId },
          { type: 'Requisition', id: `items-${requisitionId}` },
          { type: 'Requisition', id: `collaborators-${requisitionId}` },
        ]),
      );
    },
  });
  const online = live.online;
  const editingNames = new Map(live.editing.map((entry) => [entry.user.id, entry]));

  if (!order) return null;

  const items = itemsData?.data ?? [];
  const transactions = transactionsData?.data ?? [];

  const statusLower = (order.status || '').toLowerCase();

  const isDraft = statusLower === 'draft';
  // Only the creator and invited editors change a draft; others read it (older APIs send no access: allow).
  const canEditDraft = isDraft && (order.access ? order.access.can_edit_draft : true);
  // Requisitions are private: only the owner and editors act on one; storekeepers receive; others read.
  const canAct = order.access ? order.access.can_act : true;
  const canReceive = order.access ? order.access.can_receive : true;
  const ownerName = order.owner?.name ?? 'the creator';
  const lockedDraftHint = `Only ${ownerName} and invited editors can change this draft`;
  const allowed = new Set((order.allowed_transitions ?? []).map((choice) => choice.value));
  const isCompanyChannel = (order.channel?.value ?? 'company_procurement') === 'company_procurement';
  const canRevisePrices = ['submitted', 'ordered', 'received'].includes(statusLower);
  const hasCompanyReferences = ['submitted', 'ordered', 'received'].includes(statusLower);
  const requestNo = order.requisition_number;
  const receiving = order.receiving;

  const review = reviewLines(sheetLines);
  const guard = (action: () => void, mode: 'save' | 'review' | 'submit' = 'save') => {
    if (isDraft) {
      let problem = warning;
      if (mode !== 'save' && !navigator.onLine) problem = 'Reconnect and review the latest request first.';
      if (!problem && mode !== 'save') {
        const first = review.issues[0];
        if (headerLoading || headerError || freshRequisition?.id !== order.id || sheetLoading || !sheetLoaded || sheetLines.length !== order.item_count) problem = 'Wait for all lines to load or refresh the request.';
        else if (!sheetLines.length) problem = 'Add at least one line.';
        else if (first) problem = first.message + ' · ' + (sheetLines.find(line => line.id === first.itemId)?.description || 'Unnamed item');
        else if (mode === 'submit' && order.approval?.is_required && order.approval.status !== 'approved') problem = 'Request approval for this version first.';
      }
      if (problem) {
        notify.warning(problem);
        return;
      }
    }
    action();
  };

  const handlePrintRequest = async () => {
    try {
      const result = await downloadPdf({ url: `/api/labs/requisitions/${order.id}/request-form`, filename: `${requestNo}.pdf` }).unwrap();
      if (result !== null) throw result;
    } catch (err) {
      notify.error('Unable to generate the request form', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const handleReturnToDraft = async (reason: string) => {
    try {
      await changeStatus({ requisitionId, ifMatch: getRequisitionEtag(order), toStatus: 'draft', reason }).unwrap();
      notify.success('Request returned to draft');
      setIsReturnOpen(false);
    } catch (err) {
      notify.error('Unable to return the request', { description: getApiErrorMessage(err, 'Reload the request and try again.') });
    }
  };

  const handleCancelOrder = async (reason: string) => {
    try {
      await changeStatus({ requisitionId, ifMatch: getRequisitionEtag(order), toStatus: 'cancelled', reason }).unwrap();
      notify.success('Request cancelled');
      setIsCancelOpen(false);
    } catch (err) {
      notify.error('Unable to cancel the order', { description: getApiErrorMessage(err, 'Reload the order and try again.') });
    }
  };

  const handleCloseRemaining = async (reason: string) => {
    try {
      await closeRemaining({ requisitionId, ifMatch: getRequisitionEtag(order), reason }).unwrap();
      notify.success('Remaining quantity closed');
      setIsCloseRemainingOpen(false);
    } catch (err) {
      notify.error('Unable to close the remaining quantity', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    }
  };

  const handleRequestApproval = async (approverIds: number[], note: string) => {
    if (!reviewed || reviewed.id !== order.id || reviewed.version !== order.version || warning) {
      notify.warning(warning || 'The request changed. Review the latest version first.');
      setIsApprovalOpen(false);
      return;
    }
    try {
      const updated = await requestApproval({ requisitionId, ifMatch: getRequisitionEtag(order), approverIds, note }).unwrap();
      const names = updated.approval?.approvers.map((person) => person.name).join(', ');
      notify.success('Approval requested', { description: names ? `Notified ${names}.` : undefined });
      setIsApprovalOpen(false);
    } catch (err) {
      notify.error('Unable to request approval', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    }
  };

  const handleDecide = async (decision: 'approve' | 'reject', reason = '') => {
    try {
      await decideApproval({ requisitionId, ifMatch: getRequisitionEtag(order), decision, reason }).unwrap();
      notify.success(decision === 'approve' ? 'Requisition approved' : 'Approval rejected');
      setIsRejectOpen(false);
    } catch (err) {
      notify.error('Unable to record the decision', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    }
  };

  const handleRelease = async (reason: string) => {
    if (!releasing) return;
    try {
      await releaseAllocation({ requisitionId, requisitionItemId: releasing.requisitionItemId, allocationId: releasing.allocationId, reason }).unwrap();
      notify.success(`${releasing.label} unlinked`);
      setReleasing(null);
      void refetchItems();
    } catch (err) {
      notify.error('Unable to remove the link', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const lines = await loadAllLines(order.id).unwrap();
      const latest = await refetchRequisition().unwrap();
      if (latest.version !== order.version || lines.length !== latest.item_count) {
        notify.warning('The requisition changed while exporting', { description: 'Review the latest version, then export again.' });
        return;
      }
      await downloadRequisitionWorkbook(latest, lines);
    } catch (err) {
      notify.error('Unable to export to Excel', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteItem = async (item: IRequisitionItem) => {
    try {
      await deleteItem({
        requisitionId,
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

  // Amounts in the line table are shown without the currency code (stated once in the toolbar).
  const fmtAmount = (value: number) =>
    new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  const PRIORITY_TONES: Record<string, StatusTone> = { urgent: 'danger', critical: 'danger', high: 'warning', normal: 'neutral', low: 'neutral' };

  const itemColumns = [
    {
      title: 'Item',
      dataIndex: 'description',
      key: 'description',
      render: (text: string, record: IRequisitionItem) => (
        <div className={detailStyles.itemCell}>
          <div className={detailStyles.itemTitle}>
            <span>{text}</span>
            {(record.priority_name || record.priority_code) && (
              <StatusBadge fit tone={PRIORITY_TONES[(record.priority_code || '').toLowerCase()] ?? 'neutral'} label={record.priority_name || record.priority_code} />
            )}
          </div>
          {record.purpose && <div className={detailStyles.itemPurpose}>{record.purpose}</div>}
        </div>
      ),
    },
    {
      title: 'Qty',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 84,
      align: 'right' as const,
      render: (qty: number, record: IRequisitionItem) => (
        <span className={detailStyles.nowrap}>{qty} <span className={detailStyles.unit}>{record.unit || 'pcs'}</span></span>
      ),
    },
    {
      title: 'Unit price',
      dataIndex: 'unit_price',
      key: 'unit_price',
      width: 132,
      align: 'right' as const,
      render: (val: string) => {
        const amount = Number(val) || 0;
        return amount > 0
          ? <span className={detailStyles.num}>{fmtAmount(amount)}</span>
          : <span className={detailStyles.unsetCell}>To be quoted</span>;
      },
    },
    {
      title: 'Line total',
      key: 'line_total',
      width: 140,
      align: 'right' as const,
      render: (_: unknown, record: IRequisitionItem) => {
        const parsed = parseFloat(record.line_value ?? '');
        const lineVal = Number.isFinite(parsed) ? parsed : record.quantity * (parseFloat(record.unit_price || '0') || 0);
        return lineVal > 0
          ? <strong className={detailStyles.num}>{fmtAmount(lineVal)}</strong>
          : <span className={detailStyles.unsetCell}>—</span>;
      },
    },
    {
      title: 'Received',
      key: 'received',
      width: 104,
      render: (_: unknown, record: IRequisitionItem) => {
        const accepted = record.quantity_accepted ?? 0;
        const closed = record.quantity_closed ?? 0;
        const state = accepted + closed >= record.quantity ? 'complete' : accepted > 0 ? 'partial' : 'none';
        const notes = [
          record.quantity_rejected ? `${record.quantity_rejected} rejected` : '',
          closed ? `${closed} closed as not coming` : '',
        ].filter(Boolean).join(' · ');
        return (
          <Tooltip title={notes || undefined}>
            <span className={`${detailStyles.recvCell} ${detailStyles[`recv_${state}`]}`}>
              <i aria-hidden="true" />{accepted} / {record.quantity}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: 'Assets',
      key: 'linked_resource',
      width: 150,
      render: (_: unknown, record: IRequisitionItem) => (record.quantity_accepted ?? 0) === 0 && (record.allocated_count ?? 0) === 0 ? (
        <Tooltip title="Assets are linked to units accepted on a goods receipt.">
          <span className={detailStyles.unsetCell}>After receipt</span>
        </Tooltip>
      ) : (
        <AllocatedResourceCell
          requisitionItemId={record.id}
          currency={order.currency}
          onAllocate={() => setAllocatingItem(record)}
          onRelease={setReleasing}
          canChange={canAct}
        />
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 90,
      align: 'center' as const,
      render: (_: unknown, record: IRequisitionItem) => (
        <Space size={4}>
          <Tooltip title={canEditDraft ? 'Edit line item' : isDraft ? lockedDraftHint : 'Only draft lines can be edited'}>
            <Button
              size="small"
              disabled={!canEditDraft}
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
            disabled={!canEditDraft}
          >
            <Tooltip title={canEditDraft ? 'Delete line item' : isDraft ? lockedDraftHint : 'Only draft lines can be removed'}>
              <Button size="small" danger disabled={!canEditDraft} icon={<DeleteOutlined />} aria-label={`Delete ${record.description}`} />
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
        <StatusBadge tone={type === 'refund' ? 'warning' : 'success'} label={type === 'refund' ? 'Refund' : 'Payment'} />
      ),
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: string, record: IRequisitionTransaction) => (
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
            <small>Requisition</small>
            <strong>{requestNo}</strong>
          </div>
        }
        extra={
          !showSheet && online.length > 0 && (
            <Tooltip
              title={
                <>
                  Open now:
                  {online.map((user) => {
                    const cell = editingNames.get(user.id);
                    return (
                      <div key={user.id}>
                        {user.id === currentUserId ? `${user.name} (you)` : user.name}
                        {cell ? ` — editing line ${sheetLines.findIndex((line) => line.id === cell.item_id) + 1 || ''}` : ''}
                      </div>
                    );
                  })}
                </>
              }
            >
              <Avatar.Group max={{ count: 4 }} size="small" aria-label={`${online.length} people have this requisition open`}>
                {online.map((user) => (
                  <Avatar key={user.id} size="small" style={{ background: userColor(user.id), color: '#fff' }}>
                    {initials(user.name)}
                  </Avatar>
                ))}
              </Avatar.Group>
            </Tooltip>
          )
        }
        className={detailStyles.drawer}
        placement="right"
        width={expanded ? '100vw' : showSheet ? 'min(1240px, 100vw)' : 'min(920px, 100vw)'}
        open={open}
        onClose={() => {
          if (expanded) setExpandedId(null);
          else if (warning) setConfirmClose(true);
          else onClose();
        }}
      >
        <div className={detailStyles.body}>
        <div hidden={expanded}>
        <RequisitionObjectHeader
          order={order}
          items={isDraft && sheetLoaded ? sheetLines : items}
          documents={documents}
          estimatedValue={estimatedValue}
          actions={{
            printing: printingRequest,
            onPrintRequest: () => guard(() => void handlePrintRequest()),
            onCommit: !canAct || (isDraft && !canEditDraft)
              ? undefined
              : allowed.has('submitted')
                ? () => guard(() => { setReviewed(order); setReferencesMode('submit'); }, 'submit')
                : allowed.has('ordered') ? () => guard(() => { setReviewed(order); setReferencesMode('ordered'); }, 'submit') : undefined,
            onReceive: canReceive && ['submitted', 'ordered'].includes(statusLower) ? () => setIsReceiveOpen(true) : undefined,
            onEdit: canEditDraft ? () => setIsEditDraftOpen(true) : undefined,
            onReferences: canAct && hasCompanyReferences ? () => setReferencesMode('references') : undefined,
            onRevisePrices: canAct && canRevisePrices ? () => setIsReviseOpen(true) : undefined,
            onReturnToDraft: canAct && allowed.has('draft') ? () => setIsReturnOpen(true) : undefined,
            onCancel: canAct && allowed.has('cancelled') && (!isDraft || canEditDraft) ? () => guard(() => setIsCancelOpen(true)) : undefined,
            onAttachEvidence: canReceive ? (type) => setEvidenceType(type ?? 'other') : undefined,
            onShare: () => setIsShareOpen(true),
            shareCount: order.collaborator_count,
            onExportExcel: () => guard(() => void handleExportExcel()),
            exporting,
            onCloseRemaining: order.can_close_remaining ? () => setIsCloseRemainingOpen(true) : undefined,
            onRecordReturn: order.can_record_return ? () => setIsLoanReturnOpen(true) : undefined,
            onAmend: order.can_amend_order ? () => setIsAmendOpen(true) : undefined,
            onRequestApproval: order.approval?.can_request ? () => guard(() => { setReviewed(order); setIsApprovalOpen(true); }, 'review') : undefined,
            onApprove: order.approval?.can_decide ? () => guard(() => void handleDecide('approve'), 'review') : undefined,
            onReject: order.approval?.can_decide ? () => setIsRejectOpen(true) : undefined,
            approving: decidingApproval,
          }}
        />
        {isDraft && order.approval?.status === 'pending' && (
          <Alert
            type={order.approval.can_decide ? 'warning' : 'info'}
            showIcon
            message={`Approval requested by ${order.approval.requested_by?.name ?? 'the owner'}${order.approval.requested_at ? ` on ${dayjs(order.approval.requested_at).format('DD MMM YYYY, HH:mm')}` : ''}`}
            description={order.approval.note || (order.approval.can_decide ? 'You can approve or reject it.' : 'Waiting for a lab administrator who does not edit this draft.')}
          />
        )}
        {isDraft && order.approval?.status === 'rejected' && (
          <Alert
            type="error"
            showIcon
            message={`Approval rejected by ${order.approval.decided_by?.name ?? 'an approver'}`}
            description={order.approval.reason}
          />
        )}
        {statusLower === 'returned' && order.returned_at && (
          <Alert type="success" showIcon message={`Returned to the lender on ${dayjs(order.returned_at).format('DD MMM YYYY, HH:mm')}`} />
        )}
        {isDraft && !canEditDraft && (
          <Alert
            type="info"
            showIcon
            message={`${lockedDraftHint}.`}
            description={order.access?.role === 'viewer' ? 'You were invited as a viewer.' : 'Ask them to invite you as an editor.'}
            action={<Button size="small" onClick={() => setIsShareOpen(true)}>See who</Button>}
          />
        )}
        <section className={detailStyles.panel} aria-label="Request details">
          <div className={detailStyles.panelHeading}>
            <h3>Details</h3>
            {canEditDraft && <Button type="text" size="small" icon={<EditOutlined />} onClick={() => setIsEditDraftOpen(true)}>Edit</Button>}
          </div>
          <div className={detailStyles.details}>
            <dl className={detailStyles.detailGroup}>
              <h4>References</h4>
              <div><dt>{FIELD.requestNo}</dt><dd><RefId value={requestNo} copyable /></dd></div>
              {isCompanyChannel && (
                <div><dt>{FIELD.companyPrNo}</dt><dd className={order.company_request_number ? undefined : detailStyles.unset}>{order.company_request_number ? <RefId value={order.company_request_number} copyable /> : 'Not recorded'}</dd></div>
              )}
              <div>
                <dt>{referenceLabel(isCompanyChannel)}</dt>
                <dd className={order.purchase_order_number ? undefined : detailStyles.unset}>{order.purchase_order_number ? <RefId value={order.purchase_order_number} copyable /> : isCompanyChannel ? 'Not reported yet' : 'Not recorded'}</dd>
              </div>
              <div>
                <dt>{order.counterparty_label ?? 'Vendor'}</dt>
                <dd className={order.supplier ? undefined : detailStyles.unset}>{order.supplier || (isCompanyChannel ? 'Chosen by company' : 'Not recorded')}</dd>
              </div>
            </dl>
            <dl className={detailStyles.detailGroup}>
              <h4>Dates</h4>
              <div><dt>{FIELD.requestDate}</dt><dd>{order.request_date ? dayjs(order.request_date).format('DD MMM YYYY') : '—'}</dd></div>
              {order.channel?.value === 'loan'
                ? <div><dt>{FIELD.returnDueDate}</dt><dd className={order.loan_return_date ? undefined : detailStyles.unset}>{order.loan_return_date ? dayjs(order.loan_return_date).format('DD MMM YYYY') : 'Not set'}</dd></div>
                : <div><dt>{FIELD.requiredDate}</dt><dd className={order.needed_by_date ? undefined : detailStyles.unset}>{order.needed_by_date ? dayjs(order.needed_by_date).format('DD MMM YYYY') : 'Not set'}</dd></div>}
              {isCompanyChannel && (
                <div><dt>{FIELD.submissionDate}</dt><dd className={order.submitted_at ? undefined : detailStyles.unset}>{order.submitted_at ? dayjs(order.submitted_at).format('DD MMM YYYY, HH:mm') : 'Not sent'}</dd></div>
              )}
              <div><dt>{FIELD.lastModified}</dt><dd>{order.updated_at ? dayjs(order.updated_at).format('DD MMM YYYY, HH:mm') : '—'}</dd></div>
            </dl>
          </div>
          {order.notes && (
            <div className={detailStyles.detailNotes}>
              <h4>Justification</h4>
              <p>{order.notes}</p>
            </div>
          )}
        </section>
        </div>
        <section className={detailStyles.panel} aria-label="Order line items and payments">
        <Tabs
          key={order.id}
          className={detailStyles.tabs}
          defaultActiveKey={initialTab}
          tabBarStyle={expanded ? { display: 'none' } : undefined}
          items={[
            {
              key: 'items',
              forceRender: showSheet,
              label: <span className="lm-tab-label"><UnorderedListOutlined />Line items ({itemsData?.pagination?.count ?? items.length})</span>,
              children: (
                <div>
                  <div style={expanded ? { display: 'none' } : undefined} className={detailStyles.tableToolbar}>
                    <p>
                      {isDraft ? 'Every line needs a purpose before the request leaves draft.' : 'Lines are locked after the commitment step. Assets are linked to received units.'}
                      <span className={detailStyles.currencyNote}>Amounts in {order.currency}</span>
                    </p>
                    <Space>
                      {isDraft && (
                        <Segmented
                          size="small"
                          value={linesView}
                          onChange={(value) => guard(() => setLinesView(value as 'sheet' | 'table'))}
                          options={[
                            { label: 'Sheet', value: 'sheet' },
                            { label: 'Table', value: 'table' },
                          ]}
                        />
                      )}
                      {canEditDraft && !showSheet && (
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => setIsAddItemOpen(true)}
                        >
                          Add Line Item
                        </Button>
                      )}
                    </Space>
                  </div>
                  {showSheet ? (
                    <RequisitionSheet
                      key={order.id}
                      requisitionId={order.id}
                      currency={order.currency}
                      lines={sheetLines}
                      loading={sheetLoading}
                      ready={sheetLoaded}
                      readOnly={!canEditDraft}
                      priorities={priorities}
                      currentUserId={currentUserId}
                      online={live.online}
                      cellChanges={cellChanges}
                      remoteEditing={live.editing}
                      changes={live.changes}
                      announcement={live.announcement}
                      connected={live.connected}
                      onEditingChange={setEditingCell}
                      expanded={expanded}
                      onExpand={() => setExpandedId(expanded ? null : order.id)}
                      onWarning={setWarning}
                    />
                  ) : (
                  <Table
                    rowKey="id"
                    columns={canEditDraft ? itemColumns : itemColumns.filter((column) => column.key !== 'actions')}
                    dataSource={items}
                    loading={itemsLoading}
                    locale={{ emptyText: <div className={detailStyles.empty}><strong>No line items yet</strong><p>Add the first item to start recording quantities, prices and assets.</p></div> }}
                    pagination={false}
                    size="small"
                    className={styles.detailTable}
                    scroll={{ x: 820 }}
                    expandable={{
                      expandedRowRender: (record) => (
                        <AllocatedResourcesSubTable
                          requisitionItemId={record.id}
                          currency={order.currency}
                          onRelease={setReleasing}
                        />
                      ),
                      defaultExpandAllRows: false,
                    }}
                  />
                  )}
                </div>
              ),
            },
            {
              key: 'receipts',
              label: <span className="lm-tab-label"><InboxOutlined />Goods receipts{receiving?.active_receipt_count ? ` (${receiving.active_receipt_count})` : ''}</span>,
              children: (
                <GoodsReceiptsPanel
                  requisitionId={order.id}
                  status={statusLower}
                  ifMatch={getRequisitionEtag(order)}
                  items={items}
                  canReceive={canReceive}
                />
              ),
            },
            {
              key: 'documents',
              label: <span className="lm-tab-label"><PaperClipOutlined />Documents{receiving?.active_document_count ? ` (${receiving.active_document_count})` : ''}</span>,
              children: <RequisitionDocumentsPanel requisitionId={order.id} canUpload={canReceive} />,
            },
            {
              key: 'transactions',
              label: <span className="lm-tab-label"><WalletOutlined />Payments ({transactionsData?.pagination?.count ?? transactions.length})</span>,
              children: (
                <div>
                  <div className={detailStyles.tableToolbar}>
                    <p>Payment and refund records for this order.</p>
                    {canAct && (
                      <Button
                        type="primary"
                        icon={<DollarOutlined />}
                        onClick={() => setIsAddTransactionOpen(true)}
                      >
                        Record Payment / Refund
                      </Button>
                    )}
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
              key: 'discussion',
              label: 'Discussion',
              children: open && <Discussion key={order.id} id={order.id} lines={isDraft ? sheetLines : items}
                currentUserId={currentUserId} canEdit={canEditDraft} />,
            },
            {
              key: 'review',
              label: 'Review & approval',
              children: <DraftReview key={order.id} order={order} lines={isDraft ? sheetLines : items}
                payments={transactionsData && !transactionsLoading && transactionsData.pagination?.count === transactions.length ? transactions : null}
                warning={warning} ready={isDraft ? sheetLoaded && !sheetLoading : !itemsLoading} />,
            },
            {
              key: 'audit',
              label: <span className="lm-tab-label"><HistoryOutlined />Audit trail</span>,
              children: <RequisitionAuditTrail requisitionId={order.id} />,
            },
          ]}
        />
        </section>
        </div>
      </Drawer>

      <Modal open={confirmClose && open} title="Leave with unfinished changes?"
        okText="Close anyway" cancelText="Keep editing"
        onCancel={() => setConfirmClose(false)}
        onOk={() => { setConfirmClose(false); onClose(); }}>
        <p>{warning || 'The pending edits have finished.'}</p>
        <p>Queued edits may retry when you reopen this draft in this browser. Unfinished cells and conflict choices can be lost.</p>
      </Modal>

      <AddRequisitionItemModal
        open={isAddItemOpen}
        requisitionId={order.id}
        currency={order.currency}
        onClose={() => setIsAddItemOpen(false)}
        onSuccess={() => void refetchItems()}
      />

      <AddRequisitionTransactionModal
        open={isAddTransactionOpen}
        requisitionId={order.id}
        currency={order.currency}
        onClose={() => setIsAddTransactionOpen(false)}
        onSuccess={() => void refetchTransactions()}
      />

      <AllocateResourceModal
        open={Boolean(allocatingItem)}
        requisitionItemId={allocatingItem?.id ?? 0}
        itemDescription={allocatingItem?.description ?? ''}
        defaultAcquisitionPrice={allocatingItem?.unit_price}
        currency={order.currency}
        onClose={() => setAllocatingItem(null)}
        onSuccess={() => void refetchItems()}
      />

      <EditRequisitionItemModal
        open={Boolean(editingItem)}
        requisitionId={order.id}
        item={editingItem}
        currency={order.currency}
        onClose={() => setEditingItem(null)}
        onSuccess={() => void refetchItems()}
      />

      <RevisePricesModal
        open={isReviseOpen}
        requisition={order}
        items={items}
        onClose={() => setIsReviseOpen(false)}
      />

      <ReceiveGoodsModal
        open={isReceiveOpen}
        requisitionId={order.id}
        ifMatch={getRequisitionEtag(order)}
        items={items}
        onClose={() => setIsReceiveOpen(false)}
      />

      {evidenceType && (
        <UploadRequisitionDocumentModal open requisitionId={order.id} defaultType={evidenceType} onClose={() => setEvidenceType(null)} />
      )}

      {referencesMode && (
        <CompanyReferencesModal open mode={referencesMode} requisition={referencesMode === 'references' || reviewed?.id !== order.id ? order : reviewed} onClose={() => setReferencesMode(null)} />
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

      <ReasonModal
        open={isCloseRemainingOpen}
        title="Close the remaining quantity"
        description={`${receiving?.outstanding_quantity ?? 0} unit(s) still expected will be recorded as never coming (short delivery accepted or back-order cancelled). The order and what arrived stay on record; voiding a receipt later reopens its units.`}
        confirmLabel="Close remaining"
        loading={closingRemaining}
        onCancel={() => setIsCloseRemainingOpen(false)}
        onConfirm={handleCloseRemaining}
      />

      <ReasonModal
        open={isRejectOpen}
        title="Reject approval"
        description="The requester is notified with your reason; they can change the draft and ask again."
        confirmLabel="Reject"
        loading={decidingApproval}
        onCancel={() => setIsRejectOpen(false)}
        onConfirm={(reason) => handleDecide('reject', reason)}
      />

      <ReasonModal
        open={Boolean(releasing)}
        title="Remove resource link"
        description={`${releasing?.label ?? 'The resource'} will no longer be registered against this line. The resource itself is not changed; the audit trail keeps the link.`}
        confirmLabel="Remove link"
        loading={releasingAllocation}
        onCancel={() => setReleasing(null)}
        onConfirm={handleRelease}
      />

      <RequestApprovalModal
        open={isApprovalOpen}
        requisitionId={requisitionId}
        isRequired={Boolean(order.approval?.is_required)}
        currentApprovers={order.approval?.status === 'pending' ? order.approval.approvers : undefined}
        loading={requestingApproval}
        onCancel={() => setIsApprovalOpen(false)}
        onConfirm={handleRequestApproval}
      />

      {isLoanReturnOpen && <LoanReturnModal open requisition={order} onClose={() => setIsLoanReturnOpen(false)} />}

      {isAmendOpen && <AmendOrderModal open requisition={order} items={items} onClose={() => setIsAmendOpen(false)} />}

      <ShareRequisitionModal
        open={isShareOpen}
        requisition={order}
        currentUserId={currentUserId ?? undefined}
        onClose={() => setIsShareOpen(false)}
      />

      <EditRequisitionDraftModal
        open={isEditDraftOpen}
        requisition={order}
        onClose={() => setIsEditDraftOpen(false)}
        onSuccess={() => {
          void refetchItems();
          void refetchTransactions();
        }}
      />
    </>
  );
};
