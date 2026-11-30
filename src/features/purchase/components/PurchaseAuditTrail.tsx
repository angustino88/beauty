import React from 'react';
import { Alert, Collapse, Empty, Space, Spin, Tag, Timeline, Tooltip, Typography } from 'antd';
import { SafetyCertificateOutlined, WarningOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { IPurchaseAuditEvent } from '../types';
import { useGetPurchaseAuditEventsQuery, useGetPurchaseAuditIntegrityQuery } from '../receivingApi';
import { shortHash } from '../receivingMapper';

const ACTION_COLORS: Record<string, string> = {
  create: 'blue',
  update: 'blue',
  delete: 'red',
  transition: 'purple',
  receive: 'green',
  attach: 'cyan',
  void: 'red',
  reprice: 'orange',
  allocate: 'geekblue',
  transaction: 'gold',
};

const pretty = (value: unknown) => (value === null || value === undefined ? '—' : JSON.stringify(value, null, 2));

/** Append-only, hash-chained history of every change to the purchase, with an integrity check. */
export const PurchaseAuditTrail: React.FC<{ purchaseId: number }> = ({ purchaseId }) => {
  const { data: events = [], isFetching } = useGetPurchaseAuditEventsQuery(purchaseId, { skip: !purchaseId });
  const { data: integrity } = useGetPurchaseAuditIntegrityQuery(purchaseId, { skip: !purchaseId });

  if (isFetching && events.length === 0) return <Spin />;

  return (
    <div>
      {integrity && (
        <Alert
          style={{ marginBottom: 16 }}
          type={integrity.is_valid ? 'success' : 'error'}
          showIcon
          icon={integrity.is_valid ? <SafetyCertificateOutlined /> : <WarningOutlined />}
          message={integrity.is_valid ? 'Audit trail verified' : 'Audit trail integrity check FAILED'}
          description={
            integrity.is_valid
              ? `${integrity.hashed_event_count} chained event(s)${integrity.legacy_event_count ? `, ${integrity.legacy_event_count} earlier unchained` : ''} · head ${shortHash(integrity.head_hash)}`
              : `Event #${integrity.first_broken_event_id} or a later one was altered, removed or inserted outside the application. Report this to an administrator.`
          }
        />
      )}
      {events.length === 0 ? (
        <Empty description="No recorded changes" />
      ) : (
        <Timeline
          items={[...events].reverse().map((event: IPurchaseAuditEvent) => ({
            color: ACTION_COLORS[event.action] ?? 'gray',
            children: (
              <Space direction="vertical" size={2} style={{ width: '100%' }}>
                <Space wrap>
                  <Tag color={ACTION_COLORS[event.action] ?? 'default'}>{event.action_label}</Tag>
                  <Typography.Text>{event.entity_type.replace(/_/g, ' ')}{event.entity_id ? ` #${event.entity_id}` : ''}</Typography.Text>
                  <Typography.Text type="secondary">
                    {dayjs(event.occurred_at).format('DD MMM YYYY HH:mm:ss')} · {event.actor?.name ?? event.actor_ref}
                  </Typography.Text>
                  {event.event_hash && (
                    <Tooltip title={event.event_hash}>
                      <Typography.Text type="secondary" style={{ fontSize: 11 }}><code>{shortHash(event.event_hash)}</code></Typography.Text>
                    </Tooltip>
                  )}
                </Space>
                {event.reason && <Typography.Text italic>Reason: {event.reason}</Typography.Text>}
                {(event.before !== null || event.after !== null) && (
                  <Collapse
                    size="small"
                    ghost
                    items={[
                      {
                        key: 'diff',
                        label: 'Details',
                        children: (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                            <div><Typography.Text type="secondary">Before</Typography.Text><pre style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>{pretty(event.before)}</pre></div>
                            <div><Typography.Text type="secondary">After</Typography.Text><pre style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>{pretty(event.after)}</pre></div>
                          </div>
                        ),
                      },
                    ]}
                  />
                )}
              </Space>
            ),
          }))}
        />
      )}
    </div>
  );
};
