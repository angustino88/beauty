import React, { useState } from 'react';
import { Empty, Tooltip } from '@/components/ui/controls';
import {
  CheckOutlined,
  DeleteOutlined,
  DollarOutlined,
  EditOutlined,
  InboxOutlined,
  LinkOutlined,
  PaperClipOutlined,
  PlusOutlined,
  RightOutlined,
  StopOutlined,
  SwapOutlined,
  TagOutlined,
} from '@/shared/icons';
import dayjs from 'dayjs';
import { InlineAlert } from '@/shared/notifications';
import type { StatusTone } from '@/shared/status/statusTone';
import type { IRequisitionAuditEvent } from '../types';
import { useGetRequisitionAuditEventsQuery, useGetRequisitionAuditIntegrityQuery } from '../receivingApi';
import { shortHash } from '../receivingMapper';
import styles from './RequisitionAuditTrail.module.css';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { countLabel } from '@/shared/utils/countLabel';

/** Icon and tone per audit action. Only removals are red; everything else stays calm. */
const ACTION_META: Record<string, { tone: StatusTone; icon: React.ReactNode }> = {
  create: { tone: 'info', icon: <PlusOutlined /> },
  update: { tone: 'neutral', icon: <EditOutlined /> },
  transition: { tone: 'info', icon: <SwapOutlined /> },
  receive: { tone: 'success', icon: <InboxOutlined /> },
  attach: { tone: 'neutral', icon: <PaperClipOutlined /> },
  allocate: { tone: 'reserved', icon: <LinkOutlined /> },
  reprice: { tone: 'warning', icon: <TagOutlined /> },
  transaction: { tone: 'success', icon: <DollarOutlined /> },
  delete: { tone: 'danger', icon: <DeleteOutlined /> },
  void: { tone: 'danger', icon: <StopOutlined /> },
};
const FALLBACK_META = { tone: 'neutral' as StatusTone, icon: <CheckOutlined /> };

const pretty = (value: unknown) => (value === null || value === undefined ? '—' : JSON.stringify(value, null, 2));
const entityLabel = (event: IRequisitionAuditEvent) => {
  const name = event.entity_type.replace(/_/g, ' ');
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}${event.entity_id ? ` #${event.entity_id}` : ''}`;
};

function AuditEventRow({ event }: { event: IRequisitionAuditEvent }) {
  const [open, setOpen] = useState(false);
  const meta = ACTION_META[event.action] ?? FALLBACK_META;
  const hasDiff = event.before !== null || event.after !== null;
  return (
    <li className={styles.event}>
      <span className={`${styles.icon} ${styles[meta.tone]}`} aria-hidden="true">{meta.icon}</span>
      <div className={styles.body}>
        <div className={styles.titleRow}>
          <span className={styles.title}>{event.action_label}</span>
          <span className={styles.entity}>{entityLabel(event)}</span>
        </div>
        <div className={styles.meta}>
          <time dateTime={event.occurred_at}>{dayjs(event.occurred_at).format('DD MMM YYYY, HH:mm')}</time>
          <span>{event.actor?.display_name ?? event.actor_ref}</span>
          {event.event_hash && (
            <Tooltip title={`Event hash ${event.event_hash}`}>
              <code className={styles.hash}>{shortHash(event.event_hash)}</code>
            </Tooltip>
          )}
        </div>
        {event.reason && <p className={styles.reason}>Reason: {event.reason}</p>}
        {hasDiff && (
          <>
            <button
              type="button"
              className={`${styles.toggle} ${open ? styles.toggleOpen : ''}`}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <RightOutlined />
              {open ? 'Hide changes' : 'Show changes'}
            </button>
            {open && (
              <div className={styles.diff}>
                <div><label>Before</label><pre>{pretty(event.before)}</pre></div>
                <div><label>After</label><pre>{pretty(event.after)}</pre></div>
              </div>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** Append-only, hash-chained history of every change to the requisition, with an integrity check. */
export const RequisitionAuditTrail: React.FC<{ requisitionId: number }> = ({ requisitionId }) => {
  const { data: events = [], isFetching } = useGetRequisitionAuditEventsQuery(requisitionId, { skip: !requisitionId });
  const { data: integrity } = useGetRequisitionAuditIntegrityQuery(requisitionId, { skip: !requisitionId });

  if (isFetching && events.length === 0) return <ContentLoader rows={4} label="Loading audit trail" />;

  return (
    <div>
      {integrity && (
        <InlineAlert
          compact
          style={{ marginBottom: 16 }}
          variant={integrity.is_valid ? 'success' : 'error'}
          title={integrity.is_valid ? 'History verified — nothing was changed outside the app' : 'History check failed'}
          description={
            integrity.is_valid
              ? countLabel(integrity.event_count, 'chained event')
              : `Event #${integrity.first_broken_event_id} or a later one was altered, removed or inserted outside the application. Report this to an administrator.`
          }
        />
      )}
      {events.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No recorded changes" />
      ) : (
        <ol className={styles.list} aria-label="Change history, newest first">
          {[...events].reverse().map((event) => (
            <AuditEventRow key={event.id} event={event} />
          ))}
        </ol>
      )}
    </div>
  );
};
