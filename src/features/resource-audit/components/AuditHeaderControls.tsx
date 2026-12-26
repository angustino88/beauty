import { Button, Tooltip } from '@/components/ui/controls';
import { RefreshCw, UploadCloud, Volume2, VolumeX } from 'lucide-react';
import dayjs from 'dayjs';
import styles from '../pages/ResourceAuditPage.module.css';
import type { CatalogStats, PendingAuditRecord } from '../types';

/** Catalogue state, queue upload and sound, at the right of the page title. */
export function AuditHeaderControls({
  isOnline,
  catalogStats,
  isSyncingCatalog,
  syncCatalog,
  syncPagesLoaded,
  pendingQueue,
  isFlushingQueue,
  flushQueue,
  soundEnabled,
  toggleSound,
}: {
  isOnline: boolean;
  catalogStats: CatalogStats;
  isSyncingCatalog: boolean;
  syncCatalog: () => Promise<void>;
  syncPagesLoaded: number;
  pendingQueue: PendingAuditRecord[];
  isFlushingQueue: boolean;
  flushQueue: () => Promise<unknown>;
  soundEnabled: boolean;
  toggleSound: () => void;
}) {
  return (
    <div className={styles.headerControls}>
      <Tooltip
        title={
          isOnline
            ? catalogStats.lastSyncAt
              ? `Catalog synced ${dayjs(catalogStats.lastSyncAt).format('DD MMM, HH:mm')} — click to refresh`
              : 'Download catalog for offline scanning'
            : 'Offline mode'
        }
      >
        <button
          type="button"
          className={styles.syncStatusPill}
          disabled={!isOnline || isSyncingCatalog}
          onClick={() => void syncCatalog()}
        >
          <span
            className={`${styles.statusDot} ${!isOnline ? styles.statusDotOffline : ''}`}
            aria-hidden="true"
          />
          <span>{isOnline ? 'Online' : 'Offline'}</span>
          <span className={styles.pillDivider} aria-hidden="true" />
          <RefreshCw
            size={14}
            aria-hidden="true"
            className={isSyncingCatalog ? styles.spinIcon : undefined}
          />
          <span className={styles.pillCount}>
            {isSyncingCatalog
              ? `Syncing p.${Math.max(1, syncPagesLoaded)}`
              : `${catalogStats.total.toLocaleString()} items`}
          </span>
        </button>
      </Tooltip>

      {pendingQueue.length > 0 && (
        <Button
          size="middle"
          type="primary"
          icon={<UploadCloud size={14} />}
          loading={isFlushingQueue}
          disabled={!isOnline}
          onClick={() => void flushQueue()}
        >
          Sync {pendingQueue.length}
        </Button>
      )}

      <Tooltip title={soundEnabled ? 'Mute sound' : 'Unmute sound'}>
        <Button
          size="middle"
          icon={soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          aria-label={soundEnabled ? 'Mute scanner sound' : 'Unmute scanner sound'}
          aria-pressed={soundEnabled}
          onClick={toggleSound}
        />
      </Tooltip>
    </div>
  );
}
