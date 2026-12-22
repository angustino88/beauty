import { useState } from 'react';
import { Button, Checkbox, Form, Input, Modal } from '@/components/ui/controls';
import {
  useServiceDeskTicketsActionsApproveCreateByKeyMutation,
  useServiceDeskTicketsActionsRejectCreateByKeyMutation,
  useServiceDeskTicketsChecklistItemsPartialUpdateByKeyItemIdMutation,
  type TicketDetailRead,
} from '@/shared/api/generated/api';
import { notify } from '@/shared/notifications';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { StatusTone } from '@/shared/status/statusTone';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { apiErrorMessage } from '../attachments';
import sidebar from './ServiceDeskTickets.module.css';
import styles from './TicketWork.module.css';

const APPROVAL_TONES: Record<string, StatusTone> = { pending: 'reserved', approved: 'success', rejected: 'danger' };

interface TicketCardProps {
  ticket: TicketDetailRead;
  onChanged: () => Promise<unknown>;
}

/** Who must approve the request, and the decision buttons for an approver. */
export function TicketApprovalCard({ ticket, onChanged }: TicketCardProps) {
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null);
  const [comment, setComment] = useState('');
  const [approve, { isLoading: approving }] = useServiceDeskTicketsActionsApproveCreateByKeyMutation();
  const [reject, { isLoading: rejecting }] = useServiceDeskTicketsActionsRejectCreateByKeyMutation();
  const approval = ticket.approval;
  if (!approval) return null;
  const busy = approving || rejecting;
  const approvers = approval.approvers.map((user) => userLabel(user) || user.username).join(', ');

  const close = () => {
    setDecision(null);
    setComment('');
  };

  const save = async () => {
    const arg = { key: ticket.key, approvalDecisionRequest: { comment: comment.trim() } };
    try {
      if (decision === 'approve') await approve(arg).unwrap();
      else await reject(arg).unwrap();
      notify.success(decision === 'approve' ? 'Request approved' : 'Request rejected');
      close();
      await onChanged();
    } catch (error) {
      notify.error('Unable to save the decision', { description: apiErrorMessage(error) });
    }
  };

  return (
    <section className={sidebar.panelCard} aria-label="Approval">
      <header className={sidebar.panelHeader}>
        <h2 className={sidebar.panelTitle}>Approval</h2>
        <StatusBadge fit tone={APPROVAL_TONES[approval.status.value]} label={approval.status.label} />
      </header>
      <div className={styles.body}>
        <p className={styles.meta}>
          {approval.decided_by && approval.decided_at
            ? `${userLabel(approval.decided_by) || approval.decided_by.username} decided on ${formatDateTime(approval.decided_at)}`
            : `Work starts after approval by ${approvers || 'a service desk administrator'}. The SLA clock is paused until then.`}
        </p>
        {approval.comment && <p className={styles.note}>{approval.comment}</p>}
        {approval.can_decide && (
          <div className={styles.actions}>
            <Button type="primary" onClick={() => setDecision('approve')}>Approve</Button>
            <Button danger onClick={() => setDecision('reject')}>Reject</Button>
          </div>
        )}
      </div>
      <Modal
        title={decision === 'reject' ? 'Reject request' : 'Approve request'}
        open={decision !== null}
        onCancel={close}
        onOk={() => void save()}
        okText={decision === 'reject' ? 'Reject' : 'Approve'}
        okButtonProps={{ danger: decision === 'reject', disabled: decision === 'reject' && !comment.trim() }}
        confirmLoading={busy}
        destroyOnHidden
      >
        <Form layout="vertical" disabled={busy}>
          <Form.Item label={decision === 'reject' ? 'Reason for the requester' : 'Comment (optional)'} required={decision === 'reject'}>
            <Input.TextArea
              aria-label="Decision comment"
              rows={3}
              maxLength={2000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </Form.Item>
        </Form>
      </Modal>
    </section>
  );
}

/** The request form's answers and the steps to fulfil it. */
export function TicketRequestCard({ ticket, canManage, onChanged }: TicketCardProps & { canManage: boolean }) {
  const [setItem, { isLoading }] = useServiceDeskTicketsChecklistItemsPartialUpdateByKeyItemIdMutation();
  const answers = (ticket.form_answers ?? []).filter((answer) => answer.value);
  const steps = ticket.checklist_items ?? [];
  if (!answers.length && !steps.length) return null;

  const toggle = async (itemId: number, isDone: boolean) => {
    try {
      await setItem({ key: ticket.key, itemId, patchedChecklistItemUpdateRequest: { is_done: isDone } }).unwrap();
      await onChanged();
    } catch (error) {
      notify.error('Unable to update the checklist', { description: apiErrorMessage(error) });
    }
  };

  return (
    <section className={sidebar.panelCard} aria-label="Request details">
      <header className={sidebar.panelHeader}>
        <h2 className={sidebar.panelTitle}>{ticket.request_template?.name ?? 'Request details'}</h2>
        {steps.length > 0 && (
          <span className={styles.meta}>{steps.filter((step) => step.is_done).length} of {steps.length} steps done</span>
        )}
      </header>
      <div className={styles.body}>
        {answers.length > 0 && (
          <dl className={styles.answers}>
            {answers.map((answer) => (
              <div key={answer.key} style={{ display: 'contents' }}>
                <dt>{answer.label}</dt>
                <dd>{answer.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {steps.length > 0 && (
          <ul className={styles.list} aria-label="Checklist">
            {steps.map((step) => (
              <li key={step.id} className={styles.step}>
                <Checkbox
                  checked={step.is_done}
                  disabled={!canManage || isLoading}
                  onChange={(event) => void toggle(step.id, event.target.checked)}
                >
                  {step.text}
                </Checkbox>
                {step.done_by && step.done_at && (
                  <span className={styles.meta}>{userLabel(step.done_by) || step.done_by.username}, {formatDateTime(step.done_at)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
