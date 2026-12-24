import React from 'react';
import { Button, Dropdown, Tag, Tooltip } from '@/components/ui/controls';
import { transferSourceTag } from '../transferSource';
import type { MenuProps } from '@/components/ui/controls';
import {
  AuditOutlined,
  CalculatorOutlined,
  CheckCircleFilled,
  CheckOutlined,
  CloseCircleOutlined,
  CopyOutlined,
  DiffOutlined,
  ExportOutlined,
  DownOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  InboxOutlined,
  PaperClipOutlined,
  RollbackOutlined,
  StopOutlined,
  TagsOutlined,
  TeamOutlined,
} from '@/shared/icons';
import dayjs from 'dayjs';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { requisitionStatusLabel, requisitionStatusTone } from '@/shared/status/statusTone';
import { useMoneyDisplay } from '@/shared/currency';
import type { IRequisition, IRequisitionDocument, IRequisitionItem, RequisitionDocumentType } from '../types';
import styles from './RequisitionObjectHeader.module.css';
import { FIELD, referenceLabel } from '../labels';
import { RefId } from './RefId';
import { lineProgress, nextStepOf } from '../nextStep';
import { countLabel } from '@/shared/utils/countLabel';

export interface RequisitionHeaderActions {
  onCommit?: () => void;
  /** Shown as the primary action once goods can be received. */
  onReceive?: () => void;
  onEdit?: () => void;
  onPrintRequest: () => void;
  onReferences?: () => void;
  onRevisePrices?: () => void;
  onReturnToDraft?: () => void;
  onCancel?: () => void;
  /** Omitted when the caller may not upload evidence. */
  onAttachEvidence?: (type?: RequisitionDocumentType) => void;
  printing?: boolean;
  /** Opens who works on the draft (invite, roles, leave). */
  onShare?: () => void;
  shareCount?: number;
  onExportExcel?: () => void;
  exporting?: boolean;
  /** Close the units that will never arrive (short delivery accepted). */
  onCloseRemaining?: () => void;
  /** Loans: record that the equipment went back to the lender. */
  onRecordReturn?: () => void;
  /** Change the committed order (quantities, extra lines). */
  onAmend?: () => void;
  /** Start a new draft from this requisition (repeat order). */
  onDuplicate?: () => void;
  onRequestApproval?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  approving?: boolean;
  /** Shows the goods receipts (the tab below the summary). */
  onShowReceipts?: () => void;
  /** Shows the draft lines that still need a purpose (in the sheet below). */
  onShowMissingPurpose?: () => void;
}

interface Requirement {
  key: string;
  done: boolean;
  label: string;
  action?: React.ReactNode;
}

const fmtDate = (value?: string | null) => (value ? dayjs(value).format('DD MMM YYYY') : '—');

/**
 * Object-page header of a requisition: identity and status, one primary action, the channel's progress,
 * what blocks the next step, and the key figures. Replaces the separate status row, lifecycle card and metric tiles.
 */
export const RequisitionObjectHeader: React.FC<{
  order: IRequisition;
  items: IRequisitionItem[];
  /** False while the lines are being loaded: nothing is said about them until then. */
  itemsLoaded: boolean;
  documents: IRequisitionDocument[];
  estimatedValue: number;
  actions: RequisitionHeaderActions;
}> = ({ order, items, itemsLoaded, documents, estimatedValue, actions }) => {
  const money = useMoneyDisplay();
  const status = (order.status || '').toLowerCase();
  const isDraft = status === 'draft';
  const cancelled = status === 'cancelled';
  const receiving = order.receiving;
  const isCompany = (order.channel?.value ?? 'company_procurement') === 'company_procurement';
  const commit = order.allowed_transitions?.find((t) => t.value === 'submitted' || t.value === 'ordered');
  const stages = order.lifecycle?.length
    ? order.lifecycle
    : [
        { value: 'draft', label: 'Draft' },
        { value: 'submitted', label: 'Sent to company' },
        { value: 'ordered', label: 'Ordered by company' },
        { value: 'received', label: 'Received' },
      ];
  const currentIndex = stages.findIndex((s) => s.value === status);

  // What must be true before the request can leave draft (mirrors the backend channel policy).
  const requirements: Requirement[] = [];
  if (isDraft) {
    const missingPurpose = items.filter((i) => !i.purpose?.trim()).length;
    requirements.push({
      key: 'lines',
      done: items.length > 0 && missingPurpose === 0,
      label: !itemsLoaded ? 'Checking the lines…' : items.length === 0 ? 'Add at least one line' : missingPurpose ? `Purpose missing on ${countLabel(missingPurpose, 'line')}` : 'Purpose on every line',
      action: missingPurpose && actions.onShowMissingPurpose ? <Button size="small" onClick={actions.onShowMissingPurpose}>Show lines</Button> : undefined,
    });
    const evidence = order.commit_evidence ?? [];
    if (evidence.length) {
      const wanted = new Set(evidence.map((e) => e.value));
      const done = documents.some((d) => !d.is_voided && wanted.has(d.document_type));
      requirements.push({
        key: 'evidence',
        done,
        label: done ? `${evidence[evidence.length - 1].label} attached` : `${evidence.map((e) => e.label).join(' or ')}`,
        action: done || !actions.onAttachEvidence ? undefined : (
          <Button size="small" icon={<PaperClipOutlined />} onClick={() => actions.onAttachEvidence?.(evidence[evidence.length - 1].value as RequisitionDocumentType)}>
            Attach
          </Button>
        ),
      });
    }
    if (order.channel?.value === 'loan') {
      requirements.push({
        key: 'return',
        done: Boolean(order.loan_return_date),
        label: order.loan_return_date ? `Return by ${fmtDate(order.loan_return_date)}` : 'Return date',
        action: order.loan_return_date ? undefined : <Button size="small" onClick={actions.onEdit}>Set date</Button>,
      });
    }
  }
  const approval = order.approval;
  if (isDraft && approval?.is_required) {
    const approved = approval.status === 'approved';
    requirements.push({
      key: 'approval',
      done: approved,
      label: approved
        ? `Approved by ${approval.decided_by?.display_name ?? 'an approver'}`
        : approval.status === 'pending'
          ? `Awaiting approval${approval.approvers.length ? ` from ${approval.approvers.map((p) => p.display_name).join(', ')}` : ''}`
          : approval.status === 'stale'
            ? 'Changed since approval: request it again'
            : approval.status === 'rejected'
              ? `Approval rejected: ${approval.reason}`
              : 'Approval by a lab administrator',
      action: !approved && actions.onRequestApproval ? (
        <Button size="small" icon={<AuditOutlined />} onClick={actions.onRequestApproval}>
          {approval.status === 'pending' ? 'Change approvers' : 'Request approval'}
        </Button>
      ) : undefined,
    });
  }
  const blocking = requirements.filter((r) => !r.done).length;
  const ready = isDraft && blocking === 0;

  const menu: MenuProps['items'] = [
    actions.onEdit && { key: 'edit', icon: <EditOutlined />, label: 'Edit details', onClick: actions.onEdit },
    actions.onReferences && { key: 'refs', icon: <TagsOutlined />, label: isCompany ? 'Company references' : 'References', onClick: actions.onReferences },
    actions.onRevisePrices && { key: 'prices', icon: <CalculatorOutlined />, label: 'Revise prices', onClick: actions.onRevisePrices },
    actions.onAmend && { key: 'amend', icon: <DiffOutlined />, label: 'Amend order (change order)', onClick: actions.onAmend },
    actions.onCloseRemaining && { key: 'close', icon: <CloseCircleOutlined />, label: 'Close remaining quantity', onClick: actions.onCloseRemaining },
    actions.onRequestApproval && !approval?.is_required && { key: 'approval', icon: <AuditOutlined />, label: approval?.status === 'pending' ? 'Change approvers' : 'Request approval', onClick: actions.onRequestApproval },
    actions.onDuplicate && { key: 'duplicate', icon: <CopyOutlined />, label: 'Duplicate as new draft', onClick: actions.onDuplicate },
    actions.onReturnToDraft && { key: 'return', icon: <RollbackOutlined />, label: 'Returned by company', onClick: actions.onReturnToDraft },
    actions.onCancel && { type: 'divider' as const },
    actions.onCancel && { key: 'cancel', icon: <StopOutlined />, label: 'Cancel request', danger: true, onClick: actions.onCancel },
  ].filter(Boolean) as MenuProps['items'];

  const priced = receiving?.pricing_status === 'priced';
  const progress = lineProgress(items);
  const nextStep = nextStepOf(order, progress);
  const facts = [
    {
      label: FIELD.estimatedAmount,
      value: estimatedValue > 0 ? money.format(estimatedValue, order.currency) : 'To be quoted',
      note: [estimatedValue > 0 && !priced ? 'Some prices unknown' : '', money.original(estimatedValue, order.currency) ?? ''].filter(Boolean).join(' · ') || undefined,
      muted: estimatedValue <= 0,
    },
    // Nothing can arrive for a draft.
    !isDraft && {
      label: FIELD.receivedQuantity,
      // Units, not lines: one line can order many units. The lines are counted below it.
      value: receiving ? `${receiving.accepted_quantity} of ${countLabel(receiving.ordered_quantity, 'unit')}` : '—',
      note: [
        items.length ? `${progress.settled} of ${countLabel(items.length, 'line')} complete` : '',
        receiving?.rejected_quantity ? `${receiving.rejected_quantity} rejected` : '',
        receiving?.closed_quantity ? `${receiving.closed_quantity} closed as not coming` : '',
      ].filter(Boolean).join(' · ') || undefined,
      progress: receiving && receiving.ordered_quantity ? receiving.accepted_quantity / receiving.ordered_quantity : undefined,
    },
    {
      label: FIELD.documents,
      value: String(receiving?.active_document_count ?? documents.filter((d) => !d.is_voided).length),
      note: receiving?.active_receipt_count
        ? actions.onShowReceipts
          ? <button type="button" className={styles.factLink} onClick={actions.onShowReceipts}>{countLabel(receiving.active_receipt_count, 'goods receipt')}</button>
          : countLabel(receiving.active_receipt_count, 'goods receipt')
        : undefined,
    },
    order.channel?.value === 'loan'
      ? { label: FIELD.returnDueDate, value: fmtDate(order.loan_return_date) }
      : { label: FIELD.requiredDate, value: fmtDate(order.needed_by_date), muted: !order.needed_by_date },
  ].filter((fact) => fact !== false);

  return (
    <section className={styles.card} aria-label="Requisition summary">
      <div className={styles.top}>
        <div className={styles.identity}>
          <div className={styles.eyebrow}>{order.channel?.label ?? 'Company procurement'}</div>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>
              {order.supplier || (isCompany ? 'Vendor chosen by company' : `${order.counterparty_label ?? 'Counterparty'} not recorded`)}
            </h2>
            {order.supplier && transferSourceTag(order) ? (
              <Tag bordered={false} color={order.source_name ? 'gold' : undefined}>{transferSourceTag(order)}</Tag>
            ) : null}
            <StatusBadge tone={requisitionStatusTone(order.status)} label={order.status_label || requisitionStatusLabel(order.status)} />
            {order.is_overdue && (
              <Tooltip title={order.channel?.value === 'loan' && status === 'received' ? 'Kept past the return date' : 'Goods not delivered by the required date'}>
                <span><StatusBadge tone="danger" label="Overdue" /></span>
              </Tooltip>
            )}
            {Boolean(order.amendment_number) && <StatusBadge tone="info" label={`Amendment ${order.amendment_number}`} />}
            {isDraft && approval && approval.status !== 'not_requested' && (
              <StatusBadge
                tone={approval.status === 'approved' ? 'success' : approval.status === 'pending' ? 'warning' : 'danger'}
                label={approval.status_label}
                title={approval.approvers.length ? `Approvers: ${approval.approvers.map((p) => p.display_name).join(', ')}` : undefined}
              />
            )}
          </div>
          <dl className={styles.attrs}>
            <div>
              <dt>{FIELD.requestDate}</dt>
              <dd>{fmtDate(order.request_date)}</dd>
            </div>
            {isCompany && order.company_request_number && (
              <div>
                <dt>{FIELD.companyPrNo}</dt>
                <dd><RefId value={order.company_request_number} copyable /></dd>
              </div>
            )}
            {order.purchase_order_number && (
              <div>
                <dt>{referenceLabel(isCompany)}</dt>
                <dd><RefId value={order.purchase_order_number} copyable /></dd>
              </div>
            )}
            {/* A draft keeps its few figures here, so its lines start higher on the page. */}
            {isDraft && facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd title={fact.note && typeof fact.note === 'string' ? fact.note : undefined}>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={styles.actions}>
          <Tooltip title="Printable request form (PDF)">
            <Button icon={<FilePdfOutlined />} loading={actions.printing} onClick={actions.onPrintRequest} aria-label="Request form" />
          </Tooltip>
          {actions.onExportExcel && (
            <Tooltip title="Download a saved copy (Excel)">
              <Button icon={<FileExcelOutlined />} loading={actions.exporting} onClick={actions.onExportExcel} aria-label="Export to Excel" />
            </Tooltip>
          )}
          {actions.onShare && (
            <Button icon={<TeamOutlined />} onClick={actions.onShare}>
              Share{actions.shareCount ? ` (${actions.shareCount})` : ''}
            </Button>
          )}
          {menu && menu.length > 0 && (
            <Dropdown menu={{ items: menu }} trigger={['click']} placement="bottomRight">
              <Button>
                More <DownOutlined />
              </Button>
            </Dropdown>
          )}
          {actions.onApprove && (
            <Button type="primary" icon={<CheckOutlined />} loading={actions.approving} onClick={actions.onApprove}>
              Approve
            </Button>
          )}
          {actions.onReject && (
            <Button danger onClick={actions.onReject}>
              Reject
            </Button>
          )}
          {actions.onRecordReturn && (
            <Button type="primary" icon={<ExportOutlined />} onClick={actions.onRecordReturn}>
              Record return
            </Button>
          )}
          {actions.onReceive && !(commit && actions.onCommit && status === 'draft') && (
            <Button type="primary" icon={<InboxOutlined />} onClick={actions.onReceive}>
              Receive goods
            </Button>
          )}
          {commit && actions.onCommit && (
            <Tooltip title={isDraft && !ready ? 'Complete the requirements below first' : undefined}>
              <Button type={actions.onReceive ? 'default' : 'primary'} onClick={actions.onCommit} disabled={isDraft && !ready}>
                {commit.label}
              </Button>
            </Tooltip>
          )}
        </div>
      </div>

      <ol className={`${styles.stepper} ${cancelled ? styles.stepperCancelled : ''}`} aria-label="Progress">
        {stages.map((stage, index) => {
          const finished = status === 'received' || status === 'returned';
          const state = cancelled ? 'upcoming' : index < currentIndex || (finished && index <= currentIndex) ? 'done' : index === currentIndex ? 'current' : 'upcoming';
          return (
            <li key={stage.value} className={styles[`step_${state}`]} aria-current={index === currentIndex && !cancelled ? 'step' : undefined}>
              <span className={styles.dot}>{state === 'done' ? <CheckOutlined /> : index + 1}</span>
              <span className={styles.stepLabel}>{stage.label}</span>
            </li>
          );
        })}
      </ol>

      {nextStep && (
        <div className={styles.nextNote}>
          <strong>{nextStep.title}</strong>
          {nextStep.detail && <span>{nextStep.detail}</span>}
        </div>
      )}

      {isDraft && requirements.length > 0 && (
        <div className={ready ? styles.nextReady : styles.next}>
          <div className={styles.nextText}>
            <strong>{ready ? `Ready to ${commit?.label.toLowerCase() ?? 'continue'}` : `Before you ${commit?.label.toLowerCase() ?? 'continue'}`}</strong>
            <span>{ready ? 'All requirements are met. Lines will be locked after this step.' : `${blocking} requirement${blocking > 1 ? 's' : ''} left`}</span>
          </div>
          <ul className={styles.reqs}>
            {requirements.map((r) => (
              <li key={r.key} className={r.done ? styles.reqDone : styles.reqTodo}>
                <span className={styles.reqMark} aria-hidden>{r.done ? <CheckCircleFilled /> : <ExclamationCircleOutlined />}</span>
                <span className={styles.reqLabel}>{r.label}</span>
                {r.action}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isDraft && <dl className={styles.facts}>
        {facts.map((fact) => (
          <div key={fact.label} className={styles.fact}>
            <dt>{fact.label}</dt>
            <dd className={fact.muted ? styles.muted : undefined}>{fact.value}</dd>
            {'progress' in fact && fact.progress !== undefined && !isDraft && !cancelled && (
              <div className={styles.bar}><span style={{ width: `${Math.min(100, Math.round(fact.progress * 100))}%` }} /></div>
            )}
            {fact.note && <small>{fact.note}</small>}
          </div>
        ))}
      </dl>}
    </section>
  );
};
