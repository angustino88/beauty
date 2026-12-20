import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AuditSessionItemRead, AuditSessionSummaryRead } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import {
  AUDIT_CATALOG_PAGE_SIZE_MAX,
  useLazyGetAuditCatalogPageQuery,
  useRecordAuditSessionScanMutation,
  useRecordResourceAuditByUidMutation,
} from '../api';
import {
  clearCatalogStorage,
  computeCatalogStats,
  loadCatalogSnapshot,
  loadPendingAuditQueue,
  putPendingAudit,
  removePendingAudit,
  saveCatalogDelta,
} from '../storage/auditStorage';
import type {
  AuditResult,
  CatalogResource,
  PendingAuditRecord,
  ResolvedAuditTarget,
} from '../types';

export interface RecordAuditOptions {
  sessionId?: number | null;
  sessionTitle?: string;
}

export interface RecordAuditOutcome {
  idempotencyKey: string;
  auditedAt: string;
  syncStatus: 'synced' | 'replayed' | 'queued' | 'error';
  serverId?: number;
  sessionItem?: AuditSessionItemRead;
  sessionSummary?: AuditSessionSummaryRead;
  errorMessage?: string;
}

/** Upper bound on catalog pages fetched per sync run (AUDIT_CATALOG_PAGE_SIZE_MAX rows each). */
const MAX_CATALOG_SYNC_PAGES = 200;

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `audit-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function isRetryableNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (!error || typeof error !== 'object') return false;
  const status = (error as { status?: unknown }).status;
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') return true;
  if (typeof status === 'number' && status >= 500) return true;
  return false;
}

export function useAuditSync() {
  const [catalog, setCatalog] = useState<CatalogResource[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [pendingQueue, setPendingQueue] = useState<PendingAuditRecord[]>([]);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);
  const [syncPagesLoaded, setSyncPagesLoaded] = useState(0);
  const [isFlushingQueue, setIsFlushingQueue] = useState(false);
  const [isOnline, setIsOnline] = useState(
    () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false),
  );

  const [fetchCatalogPage] = useLazyGetAuditCatalogPageQuery();
  const [recordByUid] = useRecordResourceAuditByUidMutation();
  const [recordSessionScan] = useRecordAuditSessionScanMutation();

  const lastSyncAtRef = useRef<string | null>(null);
  const flushingRef = useRef(false);
  const syncingCatalogRef = useRef(false);
  const flushQueueRef = useRef<(options?: { silent?: boolean }) => Promise<unknown>>(
    () => Promise.resolve(),
  );

  useEffect(() => {
    lastSyncAtRef.current = lastSyncAt;
  }, [lastSyncAt]);

  // Hydrate offline IndexedDB catalog and pending outbox queue on mount
  useEffect(() => {
    let active = true;
    void Promise.all([loadCatalogSnapshot(), loadPendingAuditQueue()])
      .then(([snapshot, queue]) => {
        if (!active) return;
        setCatalog(snapshot.items);
        setLastSyncAt(snapshot.lastSyncAt);
        setPendingQueue(queue);
        setIsStorageReady(true);
        // Replay audits left in the outbox by a previous visit (e.g. queued offline, then the tab was
        // reloaded while online). Otherwise they only sync on the next offline→online transition.
        if (queue.length > 0 && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          void flushQueueRef.current({ silent: false });
        }
      })
      .catch(() => {
        if (!active) return;
        setIsStorageReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitAuditRequest = useCallback(
    async (
      target: ResolvedAuditTarget,
      result: AuditResult,
      remarks: string,
      auditedAt: string,
      idempotencyKey: string,
      sessionId?: number | null,
    ): Promise<{
      serverId: number;
      replayed: boolean;
      sessionItem?: AuditSessionItemRead;
      sessionSummary?: AuditSessionSummaryRead;
    }> => {
      if (!target.uid) {
        throw new Error('Resource UID is required to record an audit. Sync the catalog or look up the item online.');
      }

      if (sessionId != null) {
        const res = await recordSessionScan({
          sessionId,
          body: {
            resource_uid: target.uid,
            result,
            remarks: remarks.trim(),
            audited_at: auditedAt,
          },
          idempotencyKey,
        }).unwrap();
        return {
          serverId: res.audit.id,
          replayed: res.replayed,
          sessionItem: res.item,
          sessionSummary: res.summary,
        };
      }

      const res = await recordByUid({
        uid: target.uid,
        body: {
          result,
          remarks: remarks.trim(),
          audited_at: auditedAt,
        },
        idempotencyKey,
      }).unwrap();
      return { serverId: res.audit.id, replayed: res.replayed };
    },
    [recordByUid, recordSessionScan],
  );

  const flushQueue = useCallback(
    async (options: { silent?: boolean } = {}): Promise<{ synced: number; failed: number }> => {
      if (flushingRef.current) return { synced: 0, failed: 0 };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { synced: 0, failed: 0 };
      }

      const items = await loadPendingAuditQueue();
      if (items.length === 0) return { synced: 0, failed: 0 };

      flushingRef.current = true;
      setIsFlushingQueue(true);
      let synced = 0;
      let failed = 0;

      try {
        for (const item of items) {
          try {
            await submitAuditRequest(
              item.target,
              item.result,
              item.remarks,
              item.auditedAt,
              item.idempotencyKey,
              item.sessionId,
            );
            await removePendingAudit(item.idempotencyKey);
            synced += 1;
          } catch (error) {
            if (isRetryableNetworkError(error)) {
              const updated: PendingAuditRecord = {
                ...item,
                attempts: item.attempts + 1,
                lastError: 'Waiting for network connection',
              };
              await putPendingAudit(updated);
              break;
            }
            const updated: PendingAuditRecord = {
              ...item,
              attempts: item.attempts + 1,
              lastError: getApiErrorMessage(error, 'Server rejected this queued audit.'),
            };
            await putPendingAudit(updated);
            failed += 1;
          }
        }

        const remaining = await loadPendingAuditQueue();
        setPendingQueue(remaining);

        if (!options.silent) {
          if (synced > 0 && failed === 0) {
            notify.success(`Synced ${synced} queued audit${synced === 1 ? '' : 's'}`);
          } else if (synced > 0 && failed > 0) {
            notify.warning(`Synced ${synced} audit${synced === 1 ? '' : 's'}, ${failed} need attention`);
          } else if (failed > 0) {
            notify.error(`${failed} queued audit${failed === 1 ? '' : 's'} failed to sync`);
          }
        }
      } finally {
        flushingRef.current = false;
        setIsFlushingQueue(false);
      }

      return { synced, failed };
    },
    [submitAuditRequest],
  );

  useEffect(() => {
    flushQueueRef.current = flushQueue;
  }, [flushQueue]);

  // Track browser online/offline transitions and auto-flush pending audits when back online
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void flushQueue({ silent: false });
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushQueue]);

  const syncCatalog = useCallback(
    async (options: { full?: boolean; silent?: boolean } = {}) => {
      // Ref guard: two quick clicks (or auto-sync + click) must not run overlapping cursor walks.
      if (syncingCatalogRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (!options.silent) {
          notify.warning('Offline', {
            description: 'Connect to the network to refresh the offline audit catalog.',
          });
        }
        return;
      }

      syncingCatalogRef.current = true;
      setIsSyncingCatalog(true);
      setSyncPagesLoaded(0);

      try {
        const changedAtGte = options.full ? undefined : (lastSyncAtRef.current ?? undefined);
        const collected = [];
        let cursor: string | undefined;
        let syncStartedAt: string | null = null;
        let pages = 0;
        let isTruncated = false;

        // Cursor paging: send changed_at_gte + page_size on page 1, then cursor alone on follow-up pages
        while (pages < MAX_CATALOG_SYNC_PAGES) {
          const response = await fetchCatalogPage(
            cursor ? { cursor } : { changedAtGte, pageSize: AUDIT_CATALOG_PAGE_SIZE_MAX },
            false,
          ).unwrap();

          if (!syncStartedAt && response.meta?.sync_started_at) {
            syncStartedAt = response.meta.sync_started_at;
          }
          collected.push(...(response.data ?? []));
          pages += 1;
          setSyncPagesLoaded(pages);

          const nextCursor = response.meta?.pagination?.next_cursor ?? null;
          if (!nextCursor) break;
          if (pages >= MAX_CATALOG_SYNC_PAGES) {
            isTruncated = true;
            break;
          }
          cursor = nextCursor;
        }

        // A truncated walk must not advance the changed_at_gte watermark, otherwise the rows after the
        // page cap would be skipped by every later incremental sync. Keep the previous watermark instead.
        const snapshot = await saveCatalogDelta(collected, isTruncated ? null : syncStartedAt, {
          replaceAll: Boolean(options.full),
        });
        if (isTruncated) {
          notify.warning('Audit catalog partially synced', {
            description: `Stopped after ${MAX_CATALOG_SYNC_PAGES} pages. Sync again to load the remaining assets.`,
          });
        }
        setCatalog(snapshot.items);
        setLastSyncAt(snapshot.lastSyncAt);

        if (!options.silent) {
          notify.success('Offline audit catalog synced', {
            description: `${snapshot.items.length.toLocaleString()} auditable assets ready for instant scanning.`,
          });
        }
      } catch (error) {
        if (!options.silent) {
          notify.error('Could not sync audit catalog', {
            description: getApiErrorMessage(error, 'Check network connectivity and retry.'),
          });
        }
      } finally {
        syncingCatalogRef.current = false;
        setIsSyncingCatalog(false);
      }
    },
    [fetchCatalogPage],
  );

  const clearCatalog = useCallback(async () => {
    await clearCatalogStorage();
    setCatalog([]);
    setLastSyncAt(null);
    notify.info('Offline audit catalog cleared');
  }, []);

  const recordAudit = useCallback(
    async (
      target: ResolvedAuditTarget,
      result: AuditResult,
      remarks: string,
      options: RecordAuditOptions = {},
    ): Promise<RecordAuditOutcome> => {
      const idempotencyKey = generateIdempotencyKey();
      const auditedAt = new Date().toISOString();
      const sessionId = options.sessionId ?? null;

      const enqueueOffline = async (reason: string): Promise<RecordAuditOutcome> => {
        const record: PendingAuditRecord = {
          idempotencyKey,
          sessionId,
          sessionTitle: options.sessionTitle,
          target,
          result,
          remarks: remarks.trim(),
          auditedAt,
          createdAt: auditedAt,
          attempts: 0,
          lastError: reason,
        };
        await putPendingAudit(record);
        setPendingQueue(await loadPendingAuditQueue());
        return {
          idempotencyKey,
          auditedAt,
          syncStatus: 'queued',
        };
      };

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return enqueueOffline('Recorded offline — waiting for connection');
      }

      try {
        const response = await submitAuditRequest(
          target,
          result,
          remarks,
          auditedAt,
          idempotencyKey,
          sessionId,
        );
        return {
          idempotencyKey,
          auditedAt,
          syncStatus: response.replayed ? 'replayed' : 'synced',
          serverId: response.serverId,
          sessionItem: response.sessionItem,
          sessionSummary: response.sessionSummary,
        };
      } catch (error) {
        if (isRetryableNetworkError(error)) {
          return enqueueOffline('Network interrupted — queued for safe idempotent retry');
        }
        return {
          idempotencyKey,
          auditedAt,
          syncStatus: 'error',
          errorMessage: getApiErrorMessage(error, 'Unable to record audit.'),
        };
      }
    },
    [submitAuditRequest],
  );

  const retryQueuedAudit = useCallback(
    async (item: PendingAuditRecord): Promise<boolean> => {
      try {
        await submitAuditRequest(
          item.target,
          item.result,
          item.remarks,
          item.auditedAt,
          item.idempotencyKey,
          item.sessionId,
        );
        await removePendingAudit(item.idempotencyKey);
        setPendingQueue(await loadPendingAuditQueue());
        notify.success('Queued audit synced', { code: item.target.sku || undefined });
        return true;
      } catch (error) {
        const updated: PendingAuditRecord = {
          ...item,
          attempts: item.attempts + 1,
          lastError: getApiErrorMessage(error, 'Retry failed.'),
        };
        await putPendingAudit(updated);
        setPendingQueue(await loadPendingAuditQueue());
        notify.error('Could not sync queued audit', {
          description: updated.lastError ?? undefined,
        });
        return false;
      }
    },
    [submitAuditRequest],
  );

  const discardQueuedAudit = useCallback(async (idempotencyKey: string) => {
    await removePendingAudit(idempotencyKey);
    setPendingQueue(await loadPendingAuditQueue());
    notify.info('Removed item from offline sync queue');
  }, []);

  const catalogStats = useMemo(
    () => computeCatalogStats(catalog, lastSyncAt),
    [catalog, lastSyncAt],
  );

  return {
    catalog,
    catalogStats,
    pendingQueue,
    isStorageReady,
    isOnline,
    isSyncingCatalog,
    syncPagesLoaded,
    isFlushingQueue,
    syncCatalog,
    clearCatalog,
    recordAudit,
    flushQueue,
    retryQueuedAudit,
    discardQueuedAudit,
  };
}
