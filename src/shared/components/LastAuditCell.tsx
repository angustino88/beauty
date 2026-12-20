import { Popover, Skeleton } from '@/components/ui/controls';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useLabsResourcesUidAuditsRetrieveByUidQuery, type ResourceAuditItemRead } from '@/shared/api/generated/api';
import { StatusBadge } from './StatusBadge';
import { UserAvatar } from './UserAvatar';
import { lastAuditTone, type LastAudit } from '../utils/lastAudit';
import styles from './LastAuditCell.module.css';

dayjs.extend(relativeTime);

const HISTORY_SIZE = 4;

/* Inline so it always beats the kit’s own popover styles, whatever the stylesheet order. */
const HOVER_CARD_STYLE = {
  padding: 16,
  background: 'var(--lm-surface-popover)',
  border: '1px solid color-mix(in srgb, var(--lm-border-strong) 60%, transparent)',
  borderRadius: 12,
  boxShadow: 'var(--lm-shadow-lg)',
} as const;

/** Hover card: who audited, when, in which session, the remarks, and the audits before it. */
function LastAuditDetails({ uid, summary }: { uid: string; summary: LastAudit }) {
  const { data, isLoading, isError } = useLabsResourcesUidAuditsRetrieveByUidQuery({ uid, page: 1, pageSize: HISTORY_SIZE });
  const audits: ResourceAuditItemRead[] = data?.data ?? [];
  const latest = audits[0];
  const at = dayjs(latest?.audited_at ?? summary.auditedAt);
  const resultValue = (latest?.result?.value ?? summary.result).toUpperCase();
  const resultLabel = latest?.result?.label ?? summary.label;
  const remarks = latest?.remarks?.trim();

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Last audit</p>
          <p className={styles.when}>
            {at.format('DD MMM YYYY, HH:mm')} <span className={styles.ago}>({at.fromNow()})</span>
          </p>
        </div>
        <StatusBadge fit tone={lastAuditTone(resultValue)} label={resultLabel} />
      </div>

      {isLoading ? (
        <Skeleton active title={false} paragraph={{ rows: 3, width: ['70%', '55%', '85%'] }} />
      ) : isError || !latest ? (
        <p className={styles.muted} style={{ margin: 0, fontSize: 'var(--lm-text-xs)' }}>Audit details are not available.</p>
      ) : (
        <>
          <dl className={styles.facts}>
            <dt>Auditor</dt>
            <dd>
              <span className={styles.person}>
                <UserAvatar size={20} username={latest.auditor.username} displayName={latest.auditor.display_name} />
                {latest.auditor.display_name || latest.auditor.username}
              </span>
            </dd>
            <dt>Session</dt>
            <dd>{latest.session?.name ?? <span className={styles.muted}>Ad-hoc scan</span>}</dd>
            <dt>Remarks</dt>
            <dd>{remarks || <span className={styles.muted}>None</span>}</dd>
          </dl>

          {audits.length > 1 && (
            <div>
              <p className={styles.eyebrow}>Earlier audits</p>
              <ul className={styles.history}>
                {audits.slice(1).map((audit) => {
                  const tone = lastAuditTone((audit.result?.value ?? '').toUpperCase());
                  return (
                    <li key={audit.id} className={styles.historyRow}>
                      <span className={`${styles.dot} ${styles[`dot_${tone}`]}`} aria-hidden="true" />
                      <span className={styles.historyText}>
                        {audit.result?.label}
                        <span className={styles.muted}> · {audit.auditor.display_name || audit.auditor.username}</span>
                      </span>
                      <span className={styles.historyDate}>{dayjs(audit.audited_at).format('DD MMM YYYY')}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Result pill with the audit date underneath. Hover or focus shows the full audit details. */
export function LastAuditCell({ value, uid }: { value: LastAudit | null | undefined; uid?: string }) {
  if (!value) return <span className={styles.never}>Never audited</span>;
  const at = dayjs(value.auditedAt);
  const cell = (
    <span
      className={styles.cell}
      tabIndex={uid ? 0 : undefined}
      aria-label={`Last audit: ${value.label} on ${at.format('DD MMMM YYYY')}`}
    >
      <StatusBadge tone={lastAuditTone(value.result)} label={value.label} title="" />
      <span className={styles.date}>{at.format('DD MMM YYYY')}</span>
    </span>
  );
  if (!uid) return cell;
  return (
    <Popover
      trigger={['hover', 'focus']}
      mouseEnterDelay={0.2}
      placement="left"
      destroyOnHidden
      arrow={false}
      styles={{ container: HOVER_CARD_STYLE }}
      content={<LastAuditDetails uid={uid} summary={value} />}
    >
      {cell}
    </Popover>
  );
}
