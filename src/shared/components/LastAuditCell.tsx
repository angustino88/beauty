import dayjs from 'dayjs';
import { StatusBadge } from './StatusBadge';
import { lastAuditTone, type LastAudit } from '../utils/lastAudit';

/** Result badge and date of the newest audit; a muted "Never" when the resource was never audited. */
export function LastAuditCell({ value }: { value: LastAudit | null | undefined }) {
  if (!value) {
    return <span style={{ color: 'var(--lm-text-tertiary)' }}>Never</span>;
  }
  const at = dayjs(value.auditedAt);
  return (
    <span
      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}
      title={`Last audited ${at.format('YYYY-MM-DD HH:mm')}: ${value.label}`}
    >
      <StatusBadge fit tone={lastAuditTone(value.result)} label={value.label} />
      <span style={{ color: 'var(--lm-text-secondary)', fontSize: 12 }}>{at.format('MMM D, YYYY')}</span>
    </span>
  );
}
