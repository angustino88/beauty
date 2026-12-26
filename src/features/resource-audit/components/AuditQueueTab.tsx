import { Button, Popconfirm, Space, Tooltip, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import type { ColumnsType } from '@/components/ui/controls';
import {
  CheckCircle2,
  CloudOff,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import dayjs from 'dayjs';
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
            <span className={styles.dateCellPrimary}>{dt.format('DD MMM')}</span>
            <span className={styles.dateCellSub}>{dt.format('HH:mm:ss')}</span>
          </div>
        );
      },
    },
    {
      title: 'Resource',
      key: 'resource',
      width: 290,
      render: (_: unknown, row) => (
        <div className={styles.resourceCellStack}>
          <AuditResourceBadge type={row.target.resourceType} compact fixedWidth />
          <div className={styles.resourceCellTextCol}>
            <span className={styles.resourceCellName} title={row.target.name || row.target.sku}>
              {row.target.name || row.target.sku}
            </span>
            <Typography.Text type="secondary" className={styles.mono} style={{ fontSize: 'var(--lm-text-xs)' }}>
              {row.target.sku || row.target.uid}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Result',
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
      title: 'Status',
      key: 'status',
      render: (_: unknown, row) => (
        <div className={styles.auditLogRemarksCell}>
          {row.sessionTitle && (
            <span className={styles.sessionRefStaticPill}>{row.sessionTitle}</span>
          )}
          <Tooltip title={`Idempotency-Key: ${row.idempotencyKey}`}>
            <span style={{ fontSize: 'var(--lm-text-xs)', color: 'var(--lm-text-secondary)' }}>
              {row.lastError || 'Queued'}
            </span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 112,
      align: 'right',
      render: (_: unknown, row) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<RotateCcw size={14} />}
            disabled={!isOnline}
            onClick={() => void onRetryItem(row)}
          >
            Retry
          </Button>
          <Popconfirm
            title="Discard queued audit?"
            okText="Discard"
            okButtonProps={{ danger: true }}
            onConfirm={() => void onDiscardItem(row.idempotencyKey)}
          >
            <Tooltip title="Discard">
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
      {/* Pending Offline Queue */}
      <div className={styles.syncPanel}>
        <div className={styles.syncPanelHeader}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <h3 className={styles.syncPanelTitle}>Offline queue ({pendingQueue.length})</h3>
            <span className={styles.syncPanelMeta}>
              {isOnline ? 'Auto-syncs on reconnect' : 'Offline — saved locally'}
            </span>
          </div>
          <Button
            type={hasQueuedItems ? 'primary' : 'default'}
            icon={<UploadCloud size={16} />}
            disabled={!isOnline || !hasQueuedItems}
            loading={isFlushingQueue}
            onClick={() => void onFlushQueue()}
          >
            Sync queue now
          </Button>
        </div>

        {!hasQueuedItems ? (
          <div className={styles.syncPanelBody}>
            <div className={styles.syncedEmptyState}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>All audits synced</span>
            </div>
          </div>
        ) : (
          <Table<PendingAuditRecord>
            className={styles.auditTable}
            rowKey="idempotencyKey"
            columns={queueColumns}
            dataSource={pendingQueue}
            size="middle"
            pagination={false}
            scroll={{ x: 760 }}
          />
        )}
      </div>

      {/* Offline Catalog Cache */}
      <div className={styles.syncPanel}>
        <div className={styles.syncPanelHeader}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <h3 className={styles.syncPanelTitle}>
              Local catalog ({catalogStats.total.toLocaleString()})
            </h3>
            <span className={styles.syncPanelMeta}>
              {catalogStats.lastSyncAt
                ? `Updated ${dayjs(catalogStats.lastSyncAt).format('DD MMM, HH:mm')}`
                : 'Not synced'}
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
                ? `Syncing p.${Math.max(1, syncPagesLoaded)}…`
                : 'Sync'}
            </Button>
            <Button
              disabled={!isOnline || isSyncingCatalog}
              onClick={() => void onFullSync()}
            >
              Rebuild
            </Button>
            <Popconfirm
              title="Clear local catalog?"
              description="Pending offline audits will not be deleted."
              okText="Clear"
              onConfirm={() => void onClearCatalog()}
            >
              <Button icon={<CloudOff size={14} />} disabled={catalogStats.total === 0}>
                Clear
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
