import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { StatusBadge } from './StatusBadge';
import { lastAuditTone, type LastAudit } from '../utils/lastAudit';
import styles from './LastAuditCell.module.css';

dayjs.extend(relativeTime);

/** Recent audits read as "3 days ago"; older ones as a date. */
function auditedWhen(at: dayjs.Dayjs): string {
  const days = dayjs().startOf('day').diff(at.startOf('day'), 'day');
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return at.format('MMM D, YYYY');
}

/** Result pill with the audit date underneath; "Never" when the resource was never audited. */
export function LastAuditCell({ value }: { value: LastAudit | null | undefined }) {
  if (!value) return <span className={styles.never}>Never audited</span>;
  const at = dayjs(value.auditedAt);
  return (
    <span className={styles.cell} title={`${value.label} · audited ${at.format('YYYY-MM-DD HH:mm')}`}>
      <StatusBadge tone={lastAuditTone(value.result)} label={value.label} />
      <span className={styles.date}>{auditedWhen(at)}</span>
    </span>
  );
}
