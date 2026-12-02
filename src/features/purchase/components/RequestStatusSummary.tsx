import React from 'react';
import { Progress, Tooltip } from 'antd';
import { CheckCircleFilled, ClockCircleOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { purchaseStatusLabel, purchaseStatusTone } from '@/shared/status/statusTone';
import type { IPurchase, IPurchaseDocument, IPurchaseItem } from '../types';
import styles from './PurchaseDetail.module.css';

type CheckState = 'done' | 'todo' | 'info';

interface Check {
  key: string;
  state: CheckState;
  label: string;
  detail?: string;
}

const ICONS: Record<CheckState, React.ReactNode> = {
  done: <CheckCircleFilled className={styles.checkDone} />,
  todo: <ClockCircleOutlined className={styles.checkTodo} />,
  info: <InfoCircleOutlined className={styles.checkInfo} />,
};

/** Status, the next step and a short readiness checklist — replaces the row of loose tags. */
export const RequestStatusSummary: React.FC<{
  order: IPurchase;
  items: IPurchaseItem[];
  documents: IPurchaseDocument[];
  hint: string;
}> = ({ order, items, documents, hint }) => {
  const status = (order.status || '').toLowerCase();
  const receiving = order.receiving;
  const commitAction = order.allowed_transitions?.find((t) => t.value !== 'cancelled' && t.value !== 'draft')?.label;
  const required = order.commit_evidence ?? [];
  const requiredValues = new Set(required.map((c) => c.value));
  const hasEvidence = required.length === 0 || documents.some((d) => !d.is_voided && requiredValues.has(d.document_type));
  const missingPurpose = items.filter((item) => !item.purpose?.trim()).length;

  const checks: Check[] = [];
  let nextStep = hint;
  if (status === 'draft') {
    checks.push({
      key: 'lines',
      state: items.length > 0 && missingPurpose === 0 ? 'done' : 'todo',
      label: items.length === 0 ? 'Add at least one line' : missingPurpose ? `${missingPurpose} line(s) need a purpose` : 'Every line has a purpose',
    });
    if (required.length) {
      checks.push({
        key: 'evidence',
        state: hasEvidence ? 'done' : 'todo',
        label: hasEvidence ? 'Required document attached' : 'Attach required document',
        detail: required.map((c) => c.label).join(' or '),
      });
    }
    if (order.channel?.value === 'loan') {
      checks.push({ key: 'return', state: order.loan_return_date ? 'done' : 'todo', label: order.loan_return_date ? 'Return date set' : 'Set the return date' });
    }
    const ready = checks.every((c) => c.state === 'done');
    nextStep = ready ? `Ready — ${commitAction ?? 'continue'}` : `Complete the checklist, then ${commitAction?.toLowerCase() ?? 'continue'}`;
  }
  if (receiving && receiving.pricing_status !== 'priced') {
    checks.push({
      key: 'price',
      state: 'info',
      label: receiving.pricing_status_label,
      detail: 'Prices can be added later with “Revise prices”.',
    });
  }

  const showProgress = receiving && !['draft', 'cancelled'].includes(status) && receiving.ordered_quantity > 0;
  const percent = showProgress ? Math.round((receiving!.accepted_quantity / receiving!.ordered_quantity) * 100) : 0;

  return (
    <section className={styles.statusSummary} aria-label="Request status">
      <div className={styles.statusMain}>
        <StatusBadge tone={purchaseStatusTone(order.status)} label={order.status_label || purchaseStatusLabel(order.status)} />
        <div className={styles.statusNext}>
          <span className={styles.statusNextLabel}>Next step</span>
          <strong>{nextStep}</strong>
        </div>
        {showProgress && (
          <div className={styles.statusProgress}>
            <Progress percent={percent} size="small" showInfo={false} />
            <span>
              {receiving!.accepted_quantity}/{receiving!.ordered_quantity} units received
              {receiving!.rejected_quantity ? ` · ${receiving!.rejected_quantity} rejected` : ''}
            </span>
          </div>
        )}
      </div>
      {checks.length > 0 && (
        <ul className={styles.checklist}>
          {checks.map((check) => (
            <li key={check.key}>
              {ICONS[check.state]}
              <Tooltip title={check.detail}>
                <span className={check.state === 'todo' ? styles.checkLabelTodo : styles.checkLabel}>
                  {check.label}
                  {check.detail && check.state === 'todo' && <small>{check.detail}</small>}
                </span>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
