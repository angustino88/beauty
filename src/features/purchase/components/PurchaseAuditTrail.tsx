import React, { useState } from 'react';
import { Empty, Spin, Tooltip } from 'antd';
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
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { InlineAlert } from '@/shared/notifications';
import type { StatusTone } from '@/shared/status/statusTone';
import type { IPurchaseAuditEvent } from '../types';
import { useGetPurchaseAuditEventsQuery, useGetPurchaseAuditIntegrityQuery } from '../receivingApi';
import { shortHash } from '../receivingMapper';
import styles from './PurchaseAuditTrail.module.css';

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
const entityLabel = (event: IPurchaseAuditEvent) => {
  const name = event.entity_type.replace(/_/g, ' ');
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}${event.entity_id ? ` #${event.entity_id}` : ''}`;
};

function AuditEventRow({ event }: { event: IPurchaseAuditEvent }) {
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
          <span>{event.actor?.name ?? event.actor_ref}</span>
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

/** Append-only, hash-chained history of every change to the purchase, with an integrity check. */
export const PurchaseAuditTrail: React.FC<{ purchaseId: number }> = ({ purchaseId }) => {
  const { data: events = [], isFetching } = useGetPurchaseAuditEventsQuery(purchaseId, { skip: !purchaseId });
  const { data: integrity } = useGetPurchaseAuditIntegrityQuery(purchaseId, { skip: !purchaseId });

  if (isFetching && events.length === 0) return <Spin />;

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
              ? `${integrity.hashed_event_count} chained event(s)${integrity.legacy_event_count ? `, ${integrity.legacy_event_count} earlier unchained` : ''}`
              : `Event #${integrity.first_broken_event_id} or a later one was altered, removed or inserted outside the application. Report this to an administrator.`
          }
        />
      )}
      {events.length === 0 ? (
        <Empty description="No recorded changes" />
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
