import React, { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { usePermission } from '@/features/auth/hooks/useCan';
import {
  Avatar,
  Drawer,
  Tag,
  Tabs,
  Button,
  Space,
  Typography,
  Popconfirm,
  Segmented,
  Tooltip,
} from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import {
  PlusOutlined,
  DollarOutlined,
  LinkOutlined,
  EditOutlined,
  DeleteOutlined,
  UnorderedListOutlined,
  ExpandOutlined,
  InboxOutlined,
  PaperClipOutlined,
  WalletOutlined,
  HistoryOutlined,
  StopOutlined,
  SwapOutlined,
} from '@/shared/icons';
import dayjs from 'dayjs';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import detailStyles from './RequisitionDetail.module.css';
import type { IRequisition, IRequisitionItem, IRequisitionTransaction } from '../types';
import { getItemEtag, getRequisitionEtag } from '../mapper';
import {
  useChangeRequisitionStatusMutation,
  useDecideRequisitionApprovalMutation,
  useDownloadRequisitionDocumentMutation,
  useGetRequisitionDocumentsQuery,
  useReleaseResourceAllocationMutation,
  useRequestRequisitionApprovalMutation,
} from '../receivingApi';
import { LoanReturnModal } from './LoanReturnModal';
import { AmendOrderModal } from './AmendOrderModal';
import { CloseLinesModal } from './CloseLinesModal';
import { closeReasonLabel, replacementNotes } from '../receivingMapper';
import { ReplaceLineModal } from './ReplaceLineModal';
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
import { approvalTone, approverNames, pendingApprovalTitle } from '../approvalSummary';
import { ReceiveGoodsModal } from './ReceiveGoodsModal';
import { UploadRequisitionDocumentModal } from './UploadRequisitionDocumentModal';
import type { RequisitionDocumentType } from '../types';
import {
  requisitionApi,
  useDeleteRequisitionItemMutation,
  useDuplicateRequisitionMutation,
  useGetAllRequisitionLinesQuery,
  useGetRequisitionLineCellChangesQuery,
  useGetRequisitionByIdQuery,
  useGetRequisitionPrioritiesQuery,
  useGetRequisitionItemResourcesQuery,
  useGetEveryRequisitionItemQuery,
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
import { ExpandablePanel } from '@/shared/components/ExpandablePanel';
import { UserAvatar } from '@/shared/components/UserAvatar';
import { downloadRequisitionWorkbook } from '../workbook';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { transferSourceTag } from '../transferSource';
import type { StatusTone } from '@/shared/status/statusTone';
import { formatAmount } from '@/shared/currency';

interface ReleaseTarget {
  requisitionItemId: number;
  allocationId: number;
  label: string;
}

const resourceLabel = (r: { resource_kind?: string; resource_id: number; resource_name?: string }) =>
  `${(r.resource_kind || 'asset').toUpperCase()} #${r.resource_id}${r.resource_name ? ` — ${r.resource_name}` : ''}`;

/** "Replaces …", "Replaced by …" and why units were closed, under the line's purpose. */
const LineChangeNotes: React.FC<{ item: IRequisitionItem; items: IRequisitionItem[] }> = ({ item, items }) => {
  const { replaces, replacedBy } = replacementNotes(item, items);
  const closed = item.quantity_closed ?? 0;
  if (!replaces && replacedBy.length === 0 && !closed) return null;
  return (
    <div className={detailStyles.itemPurpose}>
      {replaces && <div>Replaces {replaces}</div>}
      {replacedBy.length > 0 && <div>Replaced by {replacedBy.join(', ')}</div>}
      {closed > 0 && (
        <div>
          {closed} closed as not coming{item.close_reason ? `: ${closeReasonLabel(item.close_reason)}` : ''}
        </div>
      )}
    </div>
  );
};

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
    return <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>Checking...</Typography.Text>;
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
        style={{ padding: 0, fontSize: 'var(--lm-text-xs)', height: 'auto' }}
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
      <Typography.Text type="secondary" style={{ fontStyle: 'italic', fontSize: 'var(--lm-text-xs)' }}>
        No physical hardware allocated to this line item yet. Click "Allocate Resource" to link equipment.
      </Typography.Text>
    );
  }

  return (
    <div style={{ margin: '6px 0', background: 'var(--lm-surface-subtle)', padding: 10, borderRadius: 6, border: '1px solid var(--lm-border-subtle)' }}>
      <Typography.Text strong style={{ fontSize: 'var(--lm-text-xs)', display: 'block', marginBottom: 6 }}>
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
  // Lines to close (all open lines when 'all'); null while the dialog is closed.
  const [closingLines, setClosingLines] = useState<number[] | 'all' | null>(null);
  const [replacingItem, setReplacingItem] = useState<IRequisitionItem | null>(null);
  const [isLoanReturnOpen, setIsLoanReturnOpen] = useState(false);
  const [isAmendOpen, setIsAmendOpen] = useState(false);
  const [isApprovalOpen, setIsApprovalOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [releasing, setReleasing] = useState<ReleaseTarget | null>(null);
  const [requestApproval, { isLoading: requestingApproval }] = useRequestRequisitionApprovalMutation();
  const [duplicate] = useDuplicateRequisitionMutation();
  const canRequest = usePermission('procurement.request');
  // Someone who only receives raises (and so may repeat) internal transfers only.
  const canReceiveGoods = usePermission('procurement.receive');
  const navigate = useNavigate();
  const [decideApproval, { isLoading: decidingApproval }] = useDecideRequisitionApprovalMutation();
  const [releaseAllocation, { isLoading: releasingAllocation }] = useReleaseResourceAllocationMutation();
  const [exporting, setExporting] = useState(false);
  // The open tab, kept per requisition: another requisition starts on `initialTab` again.
  const [tabFor, setTabFor] = useState<{ id: number; key: string } | null>(null);
  const tabsRef = useRef<HTMLElement>(null);
  const [linesView, setLinesView] = useState<'sheet' | 'table'>('sheet');
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const dispatch = useDispatch();
  const { id: currentUserId } = useAuthState();
  const [loadAllLines] = useLazyGetAllRequisitionLinesQuery();
  const [downloadPdf, { isLoading: printingRequest }] = useDownloadRequisitionDocumentMutation();
  const { data: documents = [] } = useGetRequisitionDocumentsQuery(requisition?.id ?? 0, { skip: !requisition?.id || !open });
  const [changeStatus, { isLoading: changingStatus }] = useChangeRequisitionStatusMutation();

  const requisitionId = requisition?.id ?? 0;
  const { data: freshRequisition, refetch: refetchRequisition } = useGetRequisitionByIdQuery(requisitionId, {
    skip: !requisitionId || !open,
  });
  const order = freshRequisition?.id === requisitionId ? freshRequisition : requisition;
  const [deleteItem] = useDeleteRequisitionItemMutation();

  // Every line, however many: the table, the receive dialog, amendments and close-remaining need all of them.
  const {
    data: itemsData,
    isFetching: itemsLoading,
    refetch: refetchItems,
  } = useGetEveryRequisitionItemQuery(requisitionId, { skip: !requisitionId || !open });

  const {
    data: transactionsData,
    isFetching: transactionsLoading,
    refetch: refetchTransactions,
  } = useGetRequisitionTransactionsQuery(
    { requisitionId },
    { skip: !requisitionId || !open },
  );

  const draftNow = (order?.status || '').toLowerCase() === 'draft';
  const showSheet = draftNow && linesView === 'sheet';
  const {
    data: sheetLines = [],
    isFetching: sheetLoading,
    isSuccess: sheetLoaded,
  } = useGetAllRequisitionLinesQuery(requisitionId, {
    skip: !requisitionId || !open || !showSheet,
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
  const ownerName = order.owner?.display_name ?? 'the creator';
  const lockedDraftHint = `Only ${ownerName} and invited editors can change this draft`;
  const allowed = new Set((order.allowed_transitions ?? []).map((choice) => choice.value));
  const isCompanyChannel = (order.channel?.value ?? 'company_procurement') === 'company_procurement';
  const canRevisePrices = ['submitted', 'ordered', 'received'].includes(statusLower);
  const hasCompanyReferences = ['submitted', 'ordered', 'received'].includes(statusLower);
  const requestNo = order.requisition_number;
  const receiving = order.receiving;

  const handlePrintRequest = async () => {
    try {
      const result = await downloadPdf({ url: `/api/labs/requisitions/${order.id}/request-form`, filename: `${requestNo}.pdf` }).unwrap();
      if (result !== null) throw result;
    } catch (err) {
      notify.error('Unable to generate the request form', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const handleReturnToDraft = async (reason: string, documentIds: number[]) => {
    try {
      await changeStatus({ requisitionId, ifMatch: getRequisitionEtag(order), toStatus: 'draft', reason, documentIds }).unwrap();
      notify.success('Request returned to draft');
      setIsReturnOpen(false);
    } catch (err) {
      notify.error('Unable to return the request', { description: getApiErrorMessage(err, 'Reload the request and try again.') });
    }
  };

  const handleCancelOrder = async (reason: string, documentIds: number[]) => {
    try {
      await changeStatus({ requisitionId, ifMatch: getRequisitionEtag(order), toStatus: 'cancelled', reason, documentIds }).unwrap();
      notify.success('Request cancelled');
      setIsCancelOpen(false);
    } catch (err) {
      notify.error('Unable to cancel the order', { description: getApiErrorMessage(err, 'Reload the order and try again.') });
    }
  };

  const handleDuplicate = async () => {
    try {
      const copy = await duplicate(order.id).unwrap();
      notify.success(`${copy.requisition_number || 'New draft'} created from ${order.requisition_number}`, {
        description: 'Check the quantities, prices and dates, then send it like any request.',
      });
      navigate(`/requisitions?open=${copy.id}`);
    } catch (err) {
      notify.error('Unable to duplicate the request', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const handleRequestApproval = async (approverIds: number[], note: string) => {
    try {
      const updated = await requestApproval({ requisitionId, ifMatch: getRequisitionEtag(order), approverIds, note }).unwrap();
      const names = updated.approval?.approvers.map((person) => person.display_name).join(', ');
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

  const handleRelease = async (reason: string, documentIds: number[]) => {
    if (!releasing) return;
    try {
      await releaseAllocation({
        requisitionId,
        requisitionItemId: releasing.requisitionItemId,
        allocationId: releasing.allocationId,
        reason,
        documentIds,
      }).unwrap();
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
  const fmtAmount = (value: number) => formatAmount(value, order.currency, 'en-US');
  const PRIORITY_TONES: Record<string, StatusTone> = { urgent: 'danger', critical: 'danger', high: 'warning', normal: 'neutral', low: 'neutral' };
  // A line's priority is `{id, name}`; its code comes from the priority options (the name when they aren't loaded).
  const priorityTone = (record: IRequisitionItem): StatusTone => {
    const code = priorities.find((p) => p.id === record.priority_id)?.code ?? record.priority_name ?? '';
    return PRIORITY_TONES[code.toLowerCase()] ?? 'neutral';
  };

  const itemColumns = [
    {
      title: 'Item',
      dataIndex: 'description',
      key: 'description',
      render: (text: string, record: IRequisitionItem) => (
        <div className={detailStyles.itemCell}>
          <div className={detailStyles.itemTitle}>
            <span>{text}</span>
            {record.priority_name && (
              <StatusBadge fit tone={priorityTone(record)} label={record.priority_name} />
            )}
          </div>
          {record.purpose && <div className={detailStyles.itemPurpose}>{record.purpose}</div>}
          <LineChangeNotes item={record} items={items} />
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
      render: (_: unknown, record: IRequisitionItem) => !isDraft ? (
        (record.quantity_outstanding ?? 0) > 0 && order.can_replace_lines ? (
          <Space size={4}>
            <Tooltip title="Replace: another item will be supplied instead (out of stock, no vendor, discontinued)">
              <Button size="small" icon={<SwapOutlined />} aria-label={`Replace ${record.description}`} onClick={() => setReplacingItem(record)} />
            </Tooltip>
            <Tooltip title="Close: the outstanding units will not come">
              <Button size="small" danger icon={<StopOutlined />} aria-label={`Close ${record.description}`} onClick={() => setClosingLines([record.id])} />
            </Tooltip>
          </Space>
        ) : null
      ) : (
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
          {formatAmount(parseFloat(amount || '0'), order.currency)}
        </strong>
      ),
    },
    {
      title: 'Settled date',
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
          online.length > 0 && (
            <Tooltip
              title={
                <>
                  Open now:
                  {online.map((user) => {
                    const cell = editingNames.get(user.id);
                    return (
                      <div key={user.id}>
                        {user.id === currentUserId ? `${user.display_name} (you)` : user.display_name}
                        {cell ? ` — editing line ${sheetLines.findIndex((line) => line.id === cell.item_id) + 1 || ''}` : ''}
                      </div>
                    );
                  })}
                </>
              }
            >
              <Avatar.Group max={{ count: 4 }} size="small" aria-label={`${online.length} people have this requisition open`}>
                {online.map((user) => (
                  <UserAvatar key={user.id} size={24} username={user.username} displayName={user.display_name} />
                ))}
              </Avatar.Group>
            </Tooltip>
          )
        }
        className={detailStyles.drawer}
        placement="right"
        width={showSheet ? 'min(1240px, 100vw)' : 'min(920px, 100vw)'}
        open={open}
        onClose={onClose}
      >
        <div className={detailStyles.body}>
        <RequisitionObjectHeader
          order={order}
          items={items}
          documents={documents}
          estimatedValue={estimatedValue}
          actions={{
            printing: printingRequest,
            onPrintRequest: () => void handlePrintRequest(),
            onCommit: !canAct || (isDraft && !canEditDraft)
              ? undefined
              : allowed.has('submitted')
                ? () => setReferencesMode('submit')
                : allowed.has('ordered') ? () => setReferencesMode('ordered') : undefined,
            onReceive: canReceive && ['submitted', 'ordered'].includes(statusLower) ? () => setIsReceiveOpen(true) : undefined,
            onEdit: canEditDraft ? () => setIsEditDraftOpen(true) : undefined,
            onReferences: canAct && hasCompanyReferences ? () => setReferencesMode('references') : undefined,
            onRevisePrices: canAct && canRevisePrices ? () => setIsReviseOpen(true) : undefined,
            onReturnToDraft: canAct && allowed.has('draft') ? () => setIsReturnOpen(true) : undefined,
            onCancel: canAct && allowed.has('cancelled') && (!isDraft || canEditDraft) ? () => setIsCancelOpen(true) : undefined,
            onAttachEvidence: canReceive ? (type) => setEvidenceType(type ?? 'other') : undefined,
            onShare: () => setIsShareOpen(true),
            shareCount: order.collaborator_count,
            onExportExcel: () => void handleExportExcel(),
            exporting,
            onCloseRemaining: order.can_close_remaining ? () => setClosingLines('all') : undefined,
            onRecordReturn: order.can_record_return ? () => setIsLoanReturnOpen(true) : undefined,
            onAmend: order.can_amend_order ? () => setIsAmendOpen(true) : undefined,
            onDuplicate:
              canRequest || (canReceiveGoods && order.channel?.value === 'internal_transfer')
                ? () => void handleDuplicate()
                : undefined,
            onRequestApproval: order.approval?.can_request ? () => setIsApprovalOpen(true) : undefined,
            onApprove: order.approval?.can_decide ? () => void handleDecide('approve') : undefined,
            onReject: order.approval?.can_decide ? () => setIsRejectOpen(true) : undefined,
            approving: decidingApproval,
            onShowReceipts: () => {
              setTabFor({ id: order.id, key: 'receipts' });
              tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            },
          }}
        />
        {isDraft && order.approval?.status === 'pending' && (
          <InlineAlert
            variant={order.approval.can_decide ? 'warning' : 'info'}
            title={pendingApprovalTitle(order.approval)}
            description={
              <>
                <div>
                  Requested by {order.approval.requested_by?.display_name ?? 'the owner'}
                  {order.approval.requested_at ? ` on ${dayjs(order.approval.requested_at).format('DD MMM YYYY, HH:mm')}` : ''}.
                  {order.approval.can_decide ? ' You can approve or reject it.' : ''}
                </div>
                {order.approval.note && <div>“{order.approval.note}”</div>}
              </>
            }
          />
        )}
        {isDraft && order.approval?.status === 'rejected' && (
          <InlineAlert
            variant="error"
            title={`Approval rejected by ${order.approval.decided_by?.display_name ?? 'an approver'}`}
            description={order.approval.reason}
          />
        )}
        {statusLower === 'returned' && order.returned_at && (
          <InlineAlert variant="success" title={`Returned to the lender on ${dayjs(order.returned_at).format('DD MMM YYYY, HH:mm')}`} />
        )}
        {isDraft && !canEditDraft && (
          <InlineAlert
            variant="info"
            title={`${lockedDraftHint}.`}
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
              {order.approval && (order.approval.is_required || order.approval.status !== 'not_requested') && (
                <div>
                  <dt>Approver</dt>
                  <dd className={detailStyles.approverValue}>
                    <span className={approverNames(order.approval.approvers) ? undefined : detailStyles.unset}>
                      {approverNames(order.approval.approvers) || (order.approval.status === 'not_requested' ? 'Not chosen yet' : 'Not named')}
                    </span>
                    <StatusBadge fit tone={approvalTone(order.approval.status)} label={order.approval.status_label || 'Not requested yet'} />
                  </dd>
                </div>
              )}
              <div>
                <dt>{order.counterparty_label ?? 'Vendor'}</dt>
                <dd className={order.supplier ? undefined : detailStyles.unset}>
                  {order.supplier || (isCompanyChannel ? 'Chosen by company' : 'Not recorded')}
                  {order.supplier && transferSourceTag(order) ? (
                    <Tag bordered={false} color={order.source_name ? 'gold' : undefined} style={{ marginInlineStart: 8 }}>{transferSourceTag(order)}</Tag>
                  ) : null}
                </dd>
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
        <section ref={tabsRef} className={detailStyles.panel} aria-label="Order line items and payments">
        <Tabs
          key={order.id}
          className={detailStyles.tabs}
          activeKey={tabFor?.id === order.id ? tabFor.key : initialTab}
          onChange={(key) => setTabFor({ id: order.id, key })}
          items={[
            {
              key: 'items',
              label: <span className="lm-tab-label"><UnorderedListOutlined />Line items ({itemsData?.pagination?.count ?? items.length})</span>,
              children: (
                <div>
                  <div className={detailStyles.tableToolbar}>
                    <p>
                      {isDraft ? 'Every line needs a purpose before the request leaves draft.' : 'Lines are locked after the commitment step. Assets are linked to received units.'}
                      <span className={detailStyles.currencyNote}>Amounts in {order.currency}</span>
                    </p>
                    <Space>
                      {isDraft && (
                        <Segmented
                          size="small"
                          value={linesView}
                          onChange={(value) => setLinesView(value as 'sheet' | 'table')}
                          options={[
                            { label: 'Sheet', value: 'sheet' },
                            { label: 'Table', value: 'table' },
                          ]}
                        />
                      )}
                      {showSheet && (
                        <Tooltip title="Open the sheet in a full-screen editor">
                          <Button size="small" icon={<ExpandOutlined />} onClick={() => setSheetExpanded(true)}>
                            Expand
                          </Button>
                        </Tooltip>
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
                    <ExpandablePanel
                      expanded={sheetExpanded && open}
                      onClose={() => setSheetExpanded(false)}
                      title={`Line items (${itemsData?.pagination?.count ?? items.length})`}
                      subtitle={`${requestNo} · Amounts in ${order.currency}`}
                    >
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
                        fullHeight={sheetExpanded}
                      />
                    </ExpandablePanel>
                  ) : (
                  <Table
                    rowKey="id"
                    columns={canEditDraft || (!isDraft && order.can_replace_lines) ? itemColumns : itemColumns.filter((column) => column.key !== 'actions')}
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
              key: 'audit',
              label: <span className="lm-tab-label"><HistoryOutlined />Audit trail</span>,
              children: <RequisitionAuditTrail requisitionId={order.id} />,
            },
          ]}
        />
        </section>
        </div>
      </Drawer>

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
        <CompanyReferencesModal open mode={referencesMode} requisition={order} onClose={() => setReferencesMode(null)} />
      )}

      <ReasonModal
        open={isReturnOpen}
        title="Request returned by the company"
        description="The request goes back to draft so the lab can change it and send it again."
        confirmLabel="Return to draft"
        danger={false}
        loading={changingStatus}
        evidence={{
          requisitionId,
          label: 'Company notice',
          hint: 'Attach what the company sent back: its notice or a signed correction record.',
        }}
        onCancel={() => setIsReturnOpen(false)}
        onConfirm={handleReturnToDraft}
      />

      <ReasonModal
        open={isCancelOpen}
        title="Cancel this request"
        description="Cancellation is final. The order and its history stay on record."
        confirmLabel="Cancel order"
        loading={changingStatus}
        evidence={
          isDraft
            ? undefined
            : {
                requisitionId,
                label: 'Cancellation record',
                hint: 'A sent request is cancelled on record: attach the company’s or supplier’s cancellation notice, or a signed correction record.',
              }
        }
        onCancel={() => setIsCancelOpen(false)}
        onConfirm={handleCancelOrder}
      />

      {closingLines !== null && (
        <CloseLinesModal
          open
          requisition={order}
          items={items}
          initialItemIds={closingLines === 'all' ? undefined : closingLines}
          onClose={() => setClosingLines(null)}
        />
      )}

      {replacingItem && <ReplaceLineModal open requisition={order} item={replacingItem} onClose={() => setReplacingItem(null)} />}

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
        evidence={{
          requisitionId,
          hint: 'Attach the correction record behind removing the link (e.g. the resource was registered against the wrong line).',
        }}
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
