import { Button, Empty, Popconfirm, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CloudOff, Database, RefreshCw, RotateCcw, Trash2, UploadCloud } from 'lucide-react';
import dayjs from 'dayjs';
import { InlineAlert } from '@/shared/notifications';
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  type CatalogStats,
  type PendingAuditRecord,
} from '../types';
import styles from '../pages/ResourceAuditPage.module.css';

interface AuditQueueTabProps {
  pendingQueue: PendingAuditRecord[];
  catalogStats: CatalogStats;
  isOnline: boolean;
  isSyncingCatalog: boolean;
  syncPagesLoaded: number;
  isFlushingQueue: boolean;
  onFlushQueue: () => Promise<unknown>;
  onRetryItem: (item: PendingAuditRecord) => Promise<boolean>;
  onDiscardItem: (idempotencyKey: string) => Promise<void>;
  onIncrementalSync: () => Promise<void>;
  onFullSync: () => Promise<void>;
  onClearCatalog: () => Promise<void>;
}

const RESULT_COLOR: Record<string, string> = {
  PASS: 'success',
  FAIL: 'error',
  NOT_ASSESSED: 'warning',
};

export function AuditQueueTab({
  pendingQueue,
  catalogStats,
  isOnline,
  isSyncingCatalog,
  syncPagesLoaded,
  isFlushingQueue,
  onFlushQueue,
  onRetryItem,
  onDiscardItem,
  onIncrementalSync,
  onFullSync,
  onClearCatalog,
}: AuditQueueTabProps) {
  const queueColumns: ColumnsType<PendingAuditRecord> = [
    {
      title: 'Captured At',
      dataIndex: 'auditedAt',
      key: 'auditedAt',
      width: 165,
      render: (value: string) => dayjs(value).format('MMM D, HH:mm:ss'),
    },
    {
      title: 'Resource',
      key: 'resource',
      render: (_: unknown, row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Space size={6}>
            <Tag color="purple" style={{ marginInlineEnd: 0, textTransform: 'capitalize' }}>
              {row.target.resourceType}
            </Tag>
            <span style={{ fontWeight: 600 }}>{row.target.name || row.target.sku}</span>
          </Space>
          <Typography.Text type="secondary" className={styles.mono} style={{ fontSize: 11 }}>
            {row.target.sku || row.target.uid}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Result',
      dataIndex: 'result',
      key: 'result',
      width: 130,
      render: (result: string) => (
        <Tag color={RESULT_COLOR[result] ?? 'default'} style={{ marginInlineEnd: 0 }}>
          {result}
        </Tag>
      ),
    },
    {
      title: 'Remarks',
      dataIndex: 'remarks',
      key: 'remarks',
      render: (remarks: string) => remarks || <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Status',
      key: 'status',
      render: (_: unknown, row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 12, color: 'var(--lm-text-secondary)' }}>
            {row.lastError || 'Queued for upload'}
          </span>
          <Typography.Text type="secondary" className={styles.mono} style={{ fontSize: 11 }}>
            Key: {row.idempotencyKey.slice(0, 14)}…
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 130,
      align: 'right',
      render: (_: unknown, row) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<RotateCcw size={13} />}
            disabled={!isOnline}
            onClick={() => void onRetryItem(row)}
          >
            Retry
          </Button>
          <Popconfirm
            title="Discard queued audit?"
            description="This audit has not reached the server yet."
            okText="Discard"
            okButtonProps={{ danger: true }}
            onConfirm={() => void onDiscardItem(row.idempotencyKey)}
          >
            <Button size="small" type="text" danger icon={<Trash2 size={14} />} aria-label="Discard queued audit" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className={styles.panel}>
        <div className={styles.scanBarHeader}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
              Pending Offline Audit Queue ({pendingQueue.length})
            </h3>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Every queued record carries a unique <code>Idempotency-Key</code> so retries never create duplicate server audits.
            </Typography.Text>
          </div>
          <Button
            type="primary"
            icon={<UploadCloud size={15} />}
            disabled={!isOnline || pendingQueue.length === 0}
            loading={isFlushingQueue}
            onClick={() => void onFlushQueue()}
          >
            Sync Queue Now
          </Button>
        </div>

        {!isOnline && pendingQueue.length > 0 && (
          <InlineAlert
            variant="warning"
            title="Offline — queue will auto-sync on reconnect"
            description={`${pendingQueue.length} audit${pendingQueue.length === 1 ? '' : 's'} safely persisted in local browser storage.`}
          />
        )}

        {pendingQueue.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="All recorded audits are synced with the server."
          />
        ) : (
          <Table<PendingAuditRecord>
            rowKey="idempotencyKey"
            columns={queueColumns}
            dataSource={pendingQueue}
            size="small"
            pagination={false}
            scroll={{ x: 760 }}
          />
        )}
      </div>

      <div className={styles.panel}>
        <div className={styles.scanBarHeader}>
          <div>
            <Space size={8}>
              <Database size={16} aria-hidden="true" />
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
                Offline Resource Catalog Cache
              </h3>
            </Space>
            <div style={{ fontSize: 12, color: 'var(--lm-text-tertiary)', marginTop: 2 }}>
              {catalogStats.lastSyncAt
                ? `Last synced ${dayjs(catalogStats.lastSyncAt).format('MMM D, YYYY HH:mm:ss')} · ${catalogStats.total.toLocaleString()} assets cached`
                : 'Not yet synced locally. Sync once before walking into shielded or low-signal labs.'}
            </div>
          </div>
          <Space wrap>
            <Button
              type="primary"
              icon={<RefreshCw size={14} />}
              disabled={!isOnline}
              loading={isSyncingCatalog}
              onClick={() => void onIncrementalSync()}
            >
              {isSyncingCatalog
                ? `Syncing (page ${Math.max(1, syncPagesLoaded)})...`
                : catalogStats.lastSyncAt
                  ? 'Incremental Sync'
                  : 'Download Catalog'}
            </Button>
            <Button
              disabled={!isOnline || isSyncingCatalog}
              onClick={() => void onFullSync()}
            >
              Full Rebuild
            </Button>
            <Popconfirm
              title="Clear local catalog cache?"
              description="Pending offline audits in the queue will NOT be deleted."
              okText="Clear cache"
              onConfirm={() => void onClearCatalog()}
            >
              <Button icon={<CloudOff size={14} />} disabled={catalogStats.total === 0}>
                Clear Cache
              </Button>
            </Popconfirm>
          </Space>
        </div>

        <div className={styles.catalogTypeGrid}>
          {AUDIT_RESOURCE_TYPE_OPTIONS.map((item) => (
            <div key={item.value} className={styles.kpiCard}>
              <span className={styles.kpiLabel}>{item.label}</span>
              <span className={styles.kpiValue}>
                {(catalogStats.byType[item.value] ?? 0).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
