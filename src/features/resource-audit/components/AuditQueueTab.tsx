import { Button, Popconfirm, Space, Table, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckCircle2,
  CloudOff,
  Database,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
  Wifi,
  WifiOff,
} from 'lucide-react';
import dayjs from 'dayjs';
import { InlineAlert } from '@/shared/notifications';
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  type AuditableResourceType,
  type CatalogStats,
  type PendingAuditRecord,
} from '../types';
import { AuditResourceBadge, AuditResultBadge } from './AuditBadges';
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

const TYPE_TONE_CLASS: Record<AuditableResourceType, string> = {
  equipment: styles.resTypeEquipment,
  bench: styles.resTypeBench,
  station: styles.resTypeStation,
  room: styles.resTypeRoom,
  license: styles.resTypeLicense,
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
  const hasQueuedItems = pendingQueue.length > 0;

  const queueColumns: ColumnsType<PendingAuditRecord> = [
    {
      title: 'Captured',
      dataIndex: 'auditedAt',
      key: 'auditedAt',
      width: 102,
      render: (value: string) => {
        const dt = dayjs(value);
        return (
          <div className={styles.dateCell} title={dt.format('YYYY-MM-DD HH:mm:ss')}>
            <span className={styles.dateCellPrimary}>{dt.format('MMM D')}</span>
            <span className={styles.dateCellSub}>{dt.format('HH:mm:ss')}</span>
          </div>
        );
      },
    },
    {
      title: 'Resource',
      key: 'resource',
      width: 270,
      render: (_: unknown, row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          <div className={styles.resourceCell}>
            <AuditResourceBadge type={row.target.resourceType} compact />
            <span className={styles.resourceCellName} title={row.target.name || row.target.sku}>
              {row.target.name || row.target.sku}
            </span>
          </div>
          <Typography.Text type="secondary" className={styles.mono} style={{ fontSize: 11 }}>
            {row.target.sku || row.target.uid}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Verdict',
      dataIndex: 'result',
      key: 'result',
      width: 112,
      render: (result: string) => <AuditResultBadge result={result} />,
    },
    {
      title: 'Remarks',
      dataIndex: 'remarks',
      key: 'remarks',
      ellipsis: { showTitle: true },
      render: (remarks: string) =>
        remarks ? (
          <span style={{ color: 'var(--lm-text-secondary)' }}>{remarks}</span>
        ) : (
          <Typography.Text type="secondary">—</Typography.Text>
        ),
    },
    {
      title: 'Sync Status',
      key: 'status',
      render: (_: unknown, row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 12, color: 'var(--lm-text-secondary)' }}>
            {row.lastError || 'Queued for upload'}
          </span>
          <Tooltip title={`Idempotency-Key: ${row.idempotencyKey}`}>
            <Typography.Text type="secondary" className={styles.mono} style={{ fontSize: 11 }}>
              Ref {row.idempotencyKey.slice(0, 12)}…
              {row.attempts > 0 ? ` · ${row.attempts} ${row.attempts === 1 ? 'retry' : 'retries'}` : ''}
            </Typography.Text>
          </Tooltip>
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 114,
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
            description="This audit has not been uploaded to the server yet."
            okText="Discard"
            okButtonProps={{ danger: true }}
            onConfirm={() => void onDiscardItem(row.idempotencyKey)}
          >
            <Tooltip title="Discard queued audit">
              <Button
                size="small"
                type="text"
                danger
                icon={<Trash2 size={14} />}
                aria-label="Discard queued audit"
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className={styles.syncStack}>
      {/* Top 3-Segment Readiness Summary */}
      <div className={styles.readinessStrip} role="region" aria-label="Offline audit readiness">
        <div className={styles.readinessCell}>
          <span
            className={`${styles.readinessIcon} ${
              isOnline ? styles.readinessIconSuccess : styles.readinessIconWarning
            }`}
            aria-hidden="true"
          >
            {isOnline ? <Wifi size={17} /> : <WifiOff size={17} />}
          </span>
          <div className={styles.readinessCopy}>
            <span className={styles.readinessLabel}>Connectivity</span>
            <span className={styles.readinessValue}>{isOnline ? 'Online' : 'Offline Mode'}</span>
            <span className={styles.readinessSub}>
              {isOnline
                ? 'Live lookups and immediate audit uploads active'
                : 'Using local catalog and persistent device queue'}
            </span>
          </div>
        </div>

        <div className={styles.readinessCell}>
          <span
            className={`${styles.readinessIcon} ${
              catalogStats.total > 0 ? styles.readinessIconInfo : styles.readinessIconWarning
            }`}
            aria-hidden="true"
          >
            <Database size={17} />
          </span>
          <div className={styles.readinessCopy}>
            <span className={styles.readinessLabel}>Offline Catalog</span>
            <span className={styles.readinessValue}>
              {catalogStats.total.toLocaleString()} asset{catalogStats.total === 1 ? '' : 's'}
            </span>
            <span className={styles.readinessSub}>
              {isSyncingCatalog
                ? `Syncing page ${Math.max(1, syncPagesLoaded)}…`
                : catalogStats.lastSyncAt
                  ? `Synced ${dayjs(catalogStats.lastSyncAt).format('MMM D, YYYY HH:mm')}`
                  : 'Download once before entering shielded labs'}
            </span>
          </div>
        </div>

        <div className={styles.readinessCell}>
          <span
            className={`${styles.readinessIcon} ${
              hasQueuedItems ? styles.readinessIconWarning : styles.readinessIconSuccess
            }`}
            aria-hidden="true"
          >
            {hasQueuedItems ? <UploadCloud size={17} /> : <CheckCircle2 size={17} />}
          </span>
          <div className={styles.readinessCopy}>
            <span className={styles.readinessLabel}>Outbox Queue</span>
            <span className={styles.readinessValue}>
              {hasQueuedItems ? `${pendingQueue.length} pending` : 'All synced'}
            </span>
            <span className={styles.readinessSub}>
              {hasQueuedItems
                ? 'Protected with per-scan duplicate-safe keys'
                : 'No pending local audits awaiting upload'}
            </span>
          </div>
        </div>
      </div>

      {/* Pending Offline Audit Queue */}
      <div className={styles.syncPanel}>
        <div className={styles.syncPanelHeader}>
          <div className={styles.registerTitleGroup}>
            <h3 className={styles.registerTitle}>
              Pending Offline Queue ({pendingQueue.length})
            </h3>
            <span className={styles.registerSubtitle}>
              Offline audits persist in local browser storage and upload automatically without duplicates on reconnect.
            </span>
          </div>
          <Button
            type={hasQueuedItems ? 'primary' : 'default'}
            icon={<UploadCloud size={15} />}
            disabled={!isOnline || !hasQueuedItems}
            loading={isFlushingQueue}
            onClick={() => void onFlushQueue()}
          >
            Sync Queue Now
          </Button>
        </div>

        {!hasQueuedItems ? (
          <div className={styles.syncPanelBody}>
            <div className={styles.syncedEmptyState}>
              <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <strong style={{ fontSize: 13.5 }}>All audits are synced with Lab Mango</strong>
                <span style={{ fontSize: 12, opacity: 0.9 }}>
                  If your connection drops mid-audit, scans will queue here automatically.
                </span>
              </div>
            </div>
          </div>
        ) : (
          <>
            {!isOnline && (
              <div style={{ padding: '12px 16px 0' }}>
                <InlineAlert
                  variant="warning"
                  title="Offline — queued audits will upload automatically when reconnected"
                  description={`${pendingQueue.length} audit${pendingQueue.length === 1 ? '' : 's'} safely stored on this device.`}
                />
              </div>
            )}
            <Table<PendingAuditRecord>
              className={styles.auditTable}
              rowKey="idempotencyKey"
              columns={queueColumns}
              dataSource={pendingQueue}
              size="middle"
              pagination={false}
              scroll={{ x: 780 }}
            />
          </>
        )}
      </div>

      {/* Offline Resource Catalog Cache */}
      <div className={styles.syncPanel}>
        <div className={styles.syncPanelHeader}>
          <div className={styles.registerTitleGroup}>
            <h3 className={styles.registerTitle}>Local Catalog Index</h3>
            <span className={styles.registerSubtitle}>
              {catalogStats.lastSyncAt
                ? `Last updated ${dayjs(catalogStats.lastSyncAt).format('MMM D, YYYY HH:mm:ss')} · ${catalogStats.total.toLocaleString()} indexed assets`
                : 'Not yet downloaded. Sync once for instant (<1ms) USB barcode lookups.'}
            </span>
          </div>

          <Space wrap>
            <Button
              type={!hasQueuedItems ? 'primary' : 'default'}
              icon={<RefreshCw size={14} />}
              disabled={!isOnline}
              loading={isSyncingCatalog}
              onClick={() => void onIncrementalSync()}
            >
              {isSyncingCatalog
                ? `Syncing (page ${Math.max(1, syncPagesLoaded)})…`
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

        <div className={styles.syncPanelBody}>
          <div className={styles.catalogTypeGrid}>
            {AUDIT_RESOURCE_TYPE_OPTIONS.map((item) => {
              const count = catalogStats.byType[item.value] ?? 0;
              const share =
                catalogStats.total > 0 ? Math.round((count / catalogStats.total) * 100) : 0;
              return (
                <div
                  key={item.value}
                  className={`${styles.catalogTypeCard} ${TYPE_TONE_CLASS[item.value]}`}
                >
                  <div className={styles.catalogTypeTop}>
                    <AuditResourceBadge type={item.value} compact />
                    <span className={styles.catalogTypePct}>{share}%</span>
                  </div>
                  <span className={styles.catalogTypeCount}>{count.toLocaleString()}</span>
                  <div className={styles.catalogTypeBarTrack} aria-hidden="true">
                    <div
                      className={styles.catalogTypeBarFill}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
