import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Segmented,
  Tabs,
  type InputRef,
  type MenuProps,
} from '@/components/ui/controls';
import {
  Ban,
  CloudOff,
  History,
  Play,
  ScanBarcode,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import dayjs from 'dayjs';
import { PageHeader } from '@/components/layout/PageHeader';
import type { AuditSessionItemRead, AuditSessionRead } from '@/shared/api/generated/api';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import {
  useCancelAuditSessionMutation,
  useCompleteAuditSessionMutation,
  useGetAuditSessionQuery,
  useGetAuditSessionSummaryQuery,
  useLazyLookupAuditResourcesQuery,
  useListAuditSessionItemsQuery,
  useListAuditSessionsQuery,
} from '../api';
import { AuditLogTab } from '../components/AuditLogTab';
import { AdhocChecklistPanel } from '../components/AdhocChecklistPanel';
import { AuditQueueTab } from '../components/AuditQueueTab';
import {
  AuditTargetCard,
  type ScanToStartSetupInfo,
  type SessionUnexpectedInfo,
} from '../components/AuditTargetCard';
import { CameraQrModal } from '../components/CameraQrModal';
import { CompleteSessionModal } from '../components/CompleteSessionModal';
import { ScanOmnibar, type ScanOmnibarHandle } from '../components/ScanOmnibar';
import { SessionChecklistPanel } from '../components/SessionChecklistPanel';
import {
  StartAuditSessionModal,
  type StartSessionPreset,
} from '../components/StartAuditSessionModal';
import { useAuditSync } from '../hooks/useAuditSync';
import { useUsbBarcodeScanner } from '../hooks/useUsbBarcodeScanner';
import {
  type AuditContainerKind,
  type AuditResult,
  type AuditableResourceType,
  type CatalogResource,
  type ResolvedAuditTarget,
  type SessionAuditEntry,
} from '../types';
import { playAuditFeedbackTone } from '../utils/auditFeedback';
import { formatAuditResultLabel, formatSessionStatusLabel } from '../utils/auditPresentation';
import {
  buildMissingItemsCsv,
  buildReconciliationCsv,
  computeAuditReconciliation,
  extractScopeLocations,
} from '../utils/auditReconciliation';
import {
  buildLocalScopePreview,
  buildSessionMissingCsv,
  buildSessionReportCsv,
} from '../utils/auditTree';
import { isCameraScannerSupported } from '../utils/cameraSupport';
import {
  buildSessionAuditCsv,
  matchCatalogResources,
  parseScanPayload,
  resolveSessionSyncStatus,
} from '../utils/parseScanPayload';
import { downloadCsvFile } from '../utils/downloadCsv';
import {
  catalogItemToTarget,
  lookupMatchToTarget,
  sessionItemToTarget,
  targetKey,
} from '../utils/auditTargets';
import { useStableCallback } from '../hooks/useStableCallback';
import styles from './ResourceAuditPage.module.css';
import { ScanMatchList, RapidPassCard, ScanStandby } from '../components/ScanStage';
import { AdhocScopeBar } from '../components/AdhocScopeBar';
import { AuditSessionBar } from '../components/AuditSessionBar';
import { AuditHeaderControls } from '../components/AuditHeaderControls';

const SCAN_INPUT_ID = 'lm-audit-scan-input';
const SOUND_PREF_KEY = 'lm:audit:sound';
const SESSION_STORAGE_KEY = 'lm:audit:session:v1';
const ACTIVE_SESSION_ID_KEY = 'lm:audit:activeSessionId:v1';
const MAX_STORED_SESSION_ENTRIES = 400;

type ScanMode = 'inspect' | 'rapid';

function loadStoredSession(): SessionAuditEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SessionAuditEntry[]) : [];
  } catch {
    return [];
  }
}

function loadStoredActiveSessionId(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_SESSION_ID_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isInteger(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export default function ResourceAuditPage() {
  const [activeTab, setActiveTab] = useState<'scanner' | 'log' | 'sync'>('scanner');
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [scanMode, setScanMode] = useState<ScanMode>('inspect');

  // Ad-hoc local filters (used only when no tracked AuditSession is active)
  const [scopeLocation, setScopeLocation] = useState<string | undefined>(undefined);
  const [scopeType, setScopeType] = useState<AuditableResourceType | undefined>(undefined);

  // Server-backed AuditSession state
  const [activeSessionId, setActiveSessionId] = useState<number | null>(() =>
    loadStoredActiveSessionId(),
  );
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [startModalPreset, setStartModalPreset] = useState<StartSessionPreset | null>(null);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SOUND_PREF_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [activeTarget, setActiveTarget] = useState<ResolvedAuditTarget | null>(null);
  const [activeInitialResult, setActiveInitialResult] = useState<AuditResult>('PASS');
  const [activeInitialRemarks, setActiveInitialRemarks] = useState('');
  const [activeAllowMissing, setActiveAllowMissing] = useState(false);
  const [candidates, setCandidates] = useState<ResolvedAuditTarget[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [sessionEntries, setSessionEntries] = useState<SessionAuditEntry[]>(() =>
    loadStoredSession(),
  );
  const [lastRapidEntry, setLastRapidEntry] = useState<SessionAuditEntry | null>(null);
  const [scanFlashTick, setScanFlashTick] = useState(0);

  const scanInputRef = useRef<InputRef | null>(null);
  const omnibarRef = useRef<ScanOmnibarHandle | null>(null);
  const [lastScan, setLastScan] = useState('');
  const autoSyncedOnceRef = useRef(false);

  const rapidPassMode = scanMode === 'rapid';

  const {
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
  } = useAuditSync();

  const [triggerLookup] = useLazyLookupAuditResourcesQuery();
  const [completeSession, { isLoading: isCompletingSession }] =
    useCompleteAuditSessionMutation();
  const [cancelSession, { isLoading: isCancellingSession }] =
    useCancelAuditSessionMutation();

  const sessionsListQuery = useListAuditSessionsQuery(
    { page: 1, pageSize: 50 },
    { skip: !isOnline },
  );
  const allSessions = useMemo(
    () => sessionsListQuery.data?.data ?? [],
    [sessionsListQuery.data],
  );
  const openSessions = useMemo(
    () => allSessions.filter((s) => s.status?.value === 'in_progress'),
    [allSessions],
  );
  const closedSessions = useMemo(
    () => allSessions.filter((s) => s.status?.value !== 'in_progress'),
    [allSessions],
  );

  const activeSessionQuery = useGetAuditSessionQuery(activeSessionId ?? 0, {
    skip: activeSessionId == null || !isOnline,
  });
  const activeSummaryQuery = useGetAuditSessionSummaryQuery(activeSessionId ?? 0, {
    skip: activeSessionId == null || !isOnline,
  });
  const activeItemsQuery = useListAuditSessionItemsQuery(
    { sessionId: activeSessionId ?? 0 },
    { skip: activeSessionId == null || !isOnline },
  );

  const isActiveSessionMissing = Boolean(
    activeSessionId != null
      && activeSessionQuery.isError
      && (activeSessionQuery.error as { status?: unknown } | undefined)?.status === 404,
  );

  const activeSession: AuditSessionRead | null = useMemo(() => {
    if (activeSessionId == null || isActiveSessionMissing) return null;
    return (
      activeSessionQuery.data
      ?? allSessions.find((s) => s.id === activeSessionId)
      ?? null
    );
  }, [activeSessionId, activeSessionQuery.data, allSessions, isActiveSessionMissing]);

  const activeSessionItems = useMemo(
    () => (isActiveSessionMissing ? [] : (activeItemsQuery.data?.data ?? [])),
    [activeItemsQuery.data, isActiveSessionMissing],
  );
  const activeSessionSummary = isActiveSessionMissing ? null : (activeSummaryQuery.data ?? null);
  const isActiveSessionOpen = activeSession?.status?.value === 'in_progress';
  const activeSessionQueuedCount = useMemo(
    () =>
      activeSessionId == null
        ? 0
        : pendingQueue.filter((item) => item.sessionId === activeSessionId).length,
    [activeSessionId, pendingQueue],
  );
  const isActiveSessionClosed = Boolean(activeSession && !isActiveSessionOpen);

  // Persist activeSessionId to sessionStorage (or clear if server returned 404)
  useEffect(() => {
    try {
      if (activeSessionId != null && !isActiveSessionMissing) {
        window.sessionStorage.setItem(ACTIVE_SESSION_ID_KEY, String(activeSessionId));
      } else {
        window.sessionStorage.removeItem(ACTIVE_SESSION_ID_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeSessionId, isActiveSessionMissing]);

  const catalogByUid = useMemo(() => {
    const map = new Map<string, CatalogResource>();
    for (const item of catalog) {
      map.set(item.uid.toLowerCase(), item);
    }
    return map;
  }, [catalog]);

  const sessionItemByUid = useMemo(() => {
    const map = new Map<string, AuditSessionItemRead>();
    for (const item of activeSessionItems) {
      map.set(item.resource_uid.toLowerCase(), item);
    }
    return map;
  }, [activeSessionItems]);

  const focusScanInput = useCallback(() => {
    window.setTimeout(() => {
      scanInputRef.current?.focus();
    }, 30);
  }, []);

  const blurScanInput = useCallback(() => {
    const inputEl = scanInputRef.current?.input;
    if (inputEl && document.activeElement === inputEl) {
      inputEl.blur();
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(sessionEntries.slice(0, MAX_STORED_SESSION_ENTRIES)),
      );
    } catch {
      // Ignore storage quota restrictions
    }
  }, [sessionEntries]);

  useEffect(() => {
    if (!isStorageReady || autoSyncedOnceRef.current) return;
    autoSyncedOnceRef.current = true;
    if (isOnline && catalog.length === 0) {
      void syncCatalog({ silent: true });
    }
  }, [isStorageReady, isOnline, catalog.length, syncCatalog]);

  useEffect(() => {
    if (
      activeTab === 'scanner'
      && !cameraOpen
      && !startModalOpen
      && !completeModalOpen
      && !activeTarget
    ) {
      focusScanInput();
    }
  }, [activeTab, cameraOpen, startModalOpen, completeModalOpen, activeTarget, focusScanInput]);

  useEffect(() => {
    if (activeTab !== 'scanner' || cameraOpen || startModalOpen || completeModalOpen) {
      return () => undefined;
    }
    const handleSlashFocus = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
      const inEditable =
        targetEl?.tagName === 'INPUT'
        || targetEl?.tagName === 'TEXTAREA'
        || targetEl?.tagName === 'SELECT'
        || targetEl?.isContentEditable
        || Boolean(targetEl?.closest('.lm-ui-modal, .lm-ui-drawer'));
      if (inEditable) return;
      event.preventDefault();
      scanInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleSlashFocus);
    return () => window.removeEventListener('keydown', handleSlashFocus);
  }, [activeTab, cameraOpen, completeModalOpen, startModalOpen]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_PREF_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const pendingKeys = useMemo(
    () => new Set(pendingQueue.map((item) => item.idempotencyKey)),
    [pendingQueue],
  );

  const resolvedSessionEntries = useMemo<SessionAuditEntry[]>(
    () =>
      sessionEntries.map((entry) => {
        const liveStatus = resolveSessionSyncStatus(entry, pendingKeys);
        return liveStatus === entry.syncStatus ? entry : { ...entry, syncStatus: liveStatus };
      }),
    [pendingKeys, sessionEntries],
  );

  const locationOptions = useMemo(() => extractScopeLocations(catalog), [catalog]);

  const reconciliation = useMemo(
    () =>
      computeAuditReconciliation(catalog, resolvedSessionEntries, {
        location: scopeLocation,
        resourceType: scopeType,
      }),
    [catalog, resolvedSessionEntries, scopeLocation, scopeType],
  );

  const sessionMapByTarget = useMemo(() => {
    const map = new Map<string, SessionAuditEntry>();
    for (const entry of resolvedSessionEntries) {
      const key = targetKey(entry.target);
      if (!map.has(key)) {
        map.set(key, entry);
      }
    }
    return map;
  }, [resolvedSessionEntries]);


  const openStartModal = useCallback((preset: StartSessionPreset | null = null) => {
    setStartModalPreset(preset);
    setStartModalOpen(true);
  }, []);

  const openTargetForInspection = useCallback(
    (
      target: ResolvedAuditTarget,
      options: {
        initialResult?: AuditResult;
        initialRemarks?: string;
        allowMissing?: boolean;
      } = {},
    ) => {
      setActiveInitialResult(options.initialResult ?? 'PASS');
      setActiveInitialRemarks(options.initialRemarks ?? '');
      setActiveAllowMissing(Boolean(options.allowMissing));
      setActiveTarget(target);
      setCandidates([]);
      setLookupError(null);
      omnibarRef.current?.clear();
      blurScanInput();
    },
    [blurScanInput],
  );

  const executeRecord = useCallback(
    async (
      target: ResolvedAuditTarget,
      result: AuditResult,
      remarks: string,
      options: { fromRapidPass?: boolean } = {},
    ) => {
      if (isActiveSessionClosed) {
        notify.warning('This session is closed and read-only');
        return;
      }

      setIsRecording(true);
      try {
        const outcome = await recordAudit(target, result, remarks, {
          sessionId: activeSession?.id ?? null,
          sessionTitle: activeSession?.title,
        });
        const entry: SessionAuditEntry = {
          localId: outcome.idempotencyKey,
          idempotencyKey: outcome.idempotencyKey,
          serverId: outcome.serverId,
          sessionId: activeSession?.id ?? null,
          target,
          result,
          remarks: remarks.trim(),
          auditedAt: outcome.auditedAt,
          syncStatus: outcome.syncStatus,
          errorMessage: outcome.errorMessage,
        };
        if (!activeSession) {
          setSessionEntries((prev) => [entry, ...prev]);
        }

        if (outcome.syncStatus === 'error') {
          playAuditFeedbackTone('error', soundEnabled);
          if (options.fromRapidPass) {
            setLookupError(outcome.errorMessage || 'Could not save this pass. Check the sync queue.');
          }
          notify.error('Could not record audit', {
            description: outcome.errorMessage,
            code: target.sku || undefined,
          });
          return;
        }

        playAuditFeedbackTone('success', soundEnabled);
        const resultLabel = formatAuditResultLabel(result);
        const assetTitle = target.name || target.sku;

        if (options.fromRapidPass) {
          setLastRapidEntry(entry);
        }

        if (outcome.syncStatus === 'queued') {
          notify.warning(`Queued offline: ${resultLabel}`, {
            key: 'audit-scan-feedback',
            duration: 3000,
            description: assetTitle,
            code: target.sku || undefined,
          });
        } else {
          notify.success(`Recorded: ${resultLabel}`, {
            key: 'audit-scan-feedback',
            duration: 2200,
            description: assetTitle,
            code: target.sku || undefined,
          });
        }

        setActiveTarget(null);
        setCandidates([]);
        setLookupError(null);
        focusScanInput();
        return outcome.syncStatus === 'queued' ? ('queued' as const) : ('recorded' as const);
      } finally {
        setIsRecording(false);
      }
    },
    [activeSession, focusScanInput, isActiveSessionClosed, recordAudit, soundEnabled],
  );

  const selectTarget = useCallback(
    async (target: ResolvedAuditTarget, allowRapidPass: boolean) => {
      setLookupError(null);
      setCandidates([]);

      const uidLower = target.uid?.toLowerCase() ?? '';
      const serverItem = activeSession && uidLower ? sessionItemByUid.get(uidLower) : undefined;
      const isUnexpectedInSession = Boolean(
        activeSession && (!serverItem || serverItem.membership?.value === 'unexpected'),
      );
      const alreadyScannedInSession = Boolean(
        serverItem && serverItem.status?.value !== 'pending',
      );
      const adHocExisting = !activeSession ? sessionMapByTarget.get(targetKey(target)) : undefined;

      // Safety: never auto-rapid-pass an unexpected item in a session, a closed session, or an already scanned item.
      if (
        allowRapidPass
        && rapidPassMode
        && !isActiveSessionClosed
        && !isUnexpectedInSession
        && !alreadyScannedInSession
        && !adHocExisting
      ) {
        return executeRecord(target, 'PASS', '', { fromRapidPass: true });
      }

      openTargetForInspection(target, {
        allowMissing: false,
      });
      if (alreadyScannedInSession || adHocExisting || isUnexpectedInSession) {
        playAuditFeedbackTone('duplicate', soundEnabled);
      } else {
        playAuditFeedbackTone('scan', soundEnabled);
      }
    },
    [
      activeSession,
      executeRecord,
      isActiveSessionClosed,
      openTargetForInspection,
      rapidPassMode,
      sessionItemByUid,
      sessionMapByTarget,
      soundEnabled,
    ],
  );

  const handleScanValue = useCallback(
    async (rawValue: string) => {
      const parsed = parseScanPayload(rawValue);
      if (parsed.kind === 'empty') return;

      setScanFlashTick((n) => n + 1);
      setLastScan(parsed.value);
      omnibarRef.current?.clear();
      setLookupError(null);
      setCandidates([]);
      setLastRapidEntry(null);

      const localMatch = matchCatalogResources(catalog, parsed, 10);
      if (localMatch.exact) {
        return selectTarget(catalogItemToTarget(localMatch.exact, localMatch.matchKind), true);
      }

      if (isOnline) {
        setIsLookingUp(true);
        try {
          const matches = await triggerLookup({ q: parsed.value, limit: 10 }, false).unwrap();
          if (matches.length === 1) {
            const single = matches[0];
            const isExact =
              single.match?.value === 'uid_exact'
              || single.match?.value === 'sku_exact'
              || single.match?.value === 'label_exact'
              || single.match?.value === 'name_exact';
            return selectTarget(lookupMatchToTarget(single), isExact);
          }
          if (matches.length > 1) {
            const exactServer = matches.find(
              (m) => m.match?.value === 'uid_exact'
                || m.match?.value === 'sku_exact'
                || m.match?.value === 'label_exact',
            );
            if (exactServer) {
              return selectTarget(lookupMatchToTarget(exactServer), true);
            }
            playAuditFeedbackTone('scan', soundEnabled);
            setActiveTarget(null);
            setCandidateIndex(0);
            setCandidates(matches.map(lookupMatchToTarget));
            return;
          }
        } catch (error) {
          if (localMatch.candidates.length === 0) {
            playAuditFeedbackTone('error', soundEnabled);
            setActiveTarget(null);
            setLookupError(getApiErrorMessage(error, `Could not look up "${parsed.value}".`));
            return;
          }
        } finally {
          setIsLookingUp(false);
        }
      }

      if (localMatch.candidates.length > 0) {
        playAuditFeedbackTone('scan', soundEnabled);
        setActiveTarget(null);
        setCandidateIndex(0);
        setCandidates(localMatch.candidates.map((item) => catalogItemToTarget(item, 'partial')));
        return;
      }

      playAuditFeedbackTone('error', soundEnabled);
      setActiveTarget(null);
      setLookupError(`No resource matched "${parsed.value}".`);
      focusScanInput();
    },
    [catalog, focusScanInput, isOnline, selectTarget, soundEnabled, triggerLookup],
  );

  useUsbBarcodeScanner({
    enabled:
      activeTab === 'scanner' && !cameraOpen && !startModalOpen && !completeModalOpen,
    onScan: (code) => {
      void handleScanValue(code);
    },
    dedicatedInputId: SCAN_INPUT_ID,
  });

  const handleInspectFromAuditLog = useCallback(
    async (resourceName: string, resourceType?: string) => {
      setActiveTab('scanner');
      setScanMode('inspect');
      const lowerName = resourceName.trim().toLowerCase();
      const localHit = catalog.find(
        (item) =>
          item.name.trim().toLowerCase() === lowerName
          && (!resourceType || item.resourceType === resourceType.toLowerCase()),
      );
      if (localHit) {
        openTargetForInspection(catalogItemToTarget(localHit, 'name_exact'));
        return;
      }
      await handleScanValue(resourceName);
    },
    [catalog, handleScanValue, openTargetForInspection],
  );

  const handleOpenSessionFromLog = useCallback((sessionId: number) => {
    setActiveSessionId(sessionId);
    setActiveTarget(null);
    setActiveTab('scanner');
  }, []);

  const handleCompleteSession = async (notes: string): Promise<AuditSessionRead | null> => {
    if (!activeSession) return null;
    if (activeSessionQueuedCount > 0) {
      notify.warning('Sync queued scans first', {
        description: 'Scans still in the offline queue would otherwise be recorded as Missing.',
      });
      return null;
    }
    try {
      const updated = await completeSession({
        sessionId: activeSession.id,
        body: notes ? { notes } : {},
      }).unwrap();
      setActiveTarget(null);
      notify.success('Audit session completed', {
        description:
          updated.missing_count > 0
            ? `${updated.missing_count} missing item${updated.missing_count === 1 ? '' : 's'} recorded in the audit log.`
            : 'All expected items audited.',
      });
      return updated;
    } catch (error) {
      notify.error('Could not complete session', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
      return null;
    }
  };

  const handleCancelActiveSession = () => {
    if (!activeSession) return;
    Modal.confirm({
      title: `Cancel "${activeSession.title}"?`,
      content:
        'Already recorded scans remain in the audit log. Remaining pending items will NOT be marked as Missing.',
      okText: 'Cancel session',
      okButtonProps: { danger: true },
      cancelText: 'Keep open',
      onOk: async () => {
        try {
          await cancelSession({ sessionId: activeSession.id, body: {} }).unwrap();
          setActiveTarget(null);
          notify.info('Audit session cancelled');
        } catch (error) {
          notify.error('Could not cancel session', {
            description: getApiErrorMessage(error, 'Please try again.'),
          });
        }
      },
    });
  };

  const handleExportSessionFull = useCallback(() => {
    if (!activeSession) return;
    downloadCsvFile(
      buildSessionReportCsv({ title: activeSession.title }, activeSessionItems),
      `labmango-session-${activeSession.id}-report-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`,
    );
    notify.success('Session report exported', { key: 'audit-export' });
  }, [activeSession, activeSessionItems]);

  const handleExportSessionMissing = useCallback(() => {
    if (!activeSession) return;
    downloadCsvFile(
      buildSessionMissingCsv({ title: activeSession.title }, activeSessionItems),
      `labmango-session-${activeSession.id}-missing-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`,
    );
    notify.success('Missing items CSV exported', { key: 'audit-export' });
  }, [activeSession, activeSessionItems]);

  const scopeLabel = useMemo(() => {
    const parts: string[] = [];
    if (scopeLocation) parts.push(scopeLocation);
    if (scopeType) parts.push(scopeType);
    return parts.length > 0 ? parts.join(' · ') : 'All inventory';
  }, [scopeLocation, scopeType]);

  const adHocExportMenuItems: MenuProps['items'] = [
    {
      key: 'reconciliation',
      label: `Full inventory report (${reconciliation.expectedTotal})`,
      disabled: reconciliation.expectedTotal === 0 && resolvedSessionEntries.length === 0,
      onClick: () => {
        downloadCsvFile(
          buildReconciliationCsv(reconciliation, scopeLabel),
          `labmango-inventory-reconciliation-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`,
        );
        notify.success('Inventory report exported', { key: 'audit-export' });
      },
    },
    {
      key: 'missing',
      label: `Missing items only (${reconciliation.missingCount})`,
      disabled: reconciliation.missingCount === 0,
      onClick: () => {
        downloadCsvFile(
          buildMissingItemsCsv(reconciliation.missingItems, scopeLabel),
          `labmango-missing-items-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`,
        );
        notify.success('Missing items CSV exported', { key: 'audit-export' });
      },
    },
    {
      key: 'session',
      label: `Ad-hoc scans (${resolvedSessionEntries.length})`,
      disabled: resolvedSessionEntries.length === 0,
      onClick: () => {
        downloadCsvFile(
          buildSessionAuditCsv(resolvedSessionEntries),
          `labmango-audit-scans-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`,
        );
        notify.success('Scans CSV exported', { key: 'audit-export' });
      },
    },
  ];

  const sessionExportMenuItems: MenuProps['items'] = activeSession
    ? [
        {
          key: 'session-full',
          label: `Full session report (${activeSessionItems.length})`,
          disabled: activeSessionItems.length === 0,
          onClick: handleExportSessionFull,
        },
        {
          key: 'session-missing',
          label: `Pending / missing only (${activeSession.pending_count + activeSession.missing_count})`,
          disabled: activeSession.pending_count + activeSession.missing_count === 0,
          onClick: handleExportSessionMissing,
        },
      ]
    : [];

  const sessionOverflowMenuItems: MenuProps['items'] = activeSession
    ? [
        ...(isActiveSessionOpen
          ? [
              {
                key: 'cancel-session',
                label: 'Cancel session',
                danger: true,
                icon: <Ban size={14} />,
                disabled: isCancellingSession,
                onClick: handleCancelActiveSession,
              },
            ]
          : []),
        ...(activeSession.status?.value === 'completed'
        && activeSession.missing_count + activeSession.fail_count > 0
          ? [
              {
                key: 'followup',
                label: `Start follow-up (${activeSession.missing_count + activeSession.fail_count})`,
                icon: <Play size={14} />,
                onClick: () =>
                  openStartModal({
                    scopeKind: 'custom',
                    sourceSessionId: activeSession.id,
                    title: `Follow-up: ${activeSession.title}`,
                  }),
              },
            ]
          : []),
        {
          key: 'switch-adhoc',
          label: 'Switch to ad-hoc mode',
          onClick: () => {
            setActiveSessionId(null);
            setActiveTarget(null);
          },
        },
      ]
    : [];

  const handleClearSession = () => {
    setSessionEntries([]);
    setLastRapidEntry(null);
  };

  // Determine target context inside active session vs ad-hoc
  const activeTargetUidLower = activeTarget?.uid?.toLowerCase() ?? '';
  const activeSessionTargetItem =
    activeSession && activeTargetUidLower
      ? sessionItemByUid.get(activeTargetUidLower)
      : undefined;

  const sessionUnexpectedInfo: SessionUnexpectedInfo | null = useMemo(() => {
    if (!activeSession || !activeTarget) return null;
    if (activeSessionTargetItem && activeSessionTargetItem.membership?.value === 'expected') {
      return null;
    }
    return {
      sessionTitle: activeSession.title,
      expectedLocationPath: activeTarget.location || 'Unassigned',
    };
  }, [activeSession, activeSessionTargetItem, activeTarget]);

  // Scan-to-Start banner when scanning a Room / Station / Bench outside an active session
  const scanToStartSetup: ScanToStartSetupInfo | null = useMemo(() => {
    if (activeSession || !activeTarget) return null;
    const rt = activeTarget.resourceType;
    if (rt !== 'room' && rt !== 'station' && rt !== 'bench') return null;
    const catItem = activeTarget.uid ? catalogByUid.get(activeTarget.uid.toLowerCase()) : undefined;
    const containerId = activeTarget.id ?? catItem?.id;
    if (containerId == null) return null;
    const containerKind: AuditContainerKind = rt;
    const preview = buildLocalScopePreview(catalog, {
      scopeKind: 'container',
      rootRoomId: containerKind === 'room' ? containerId : null,
      rootStationId: containerKind === 'station' ? containerId : null,
      rootBenchId: containerKind === 'bench' ? containerId : null,
      includeDescendants: true,
      includeLicenses: true,
    });
    return {
      containerKind,
      containerId,
      containerName: activeTarget.name || activeTarget.sku,
      itemCount: Math.max(1, preview.totalCount),
    };
  }, [activeSession, activeTarget, catalog, catalogByUid]);

  const activeDuplicateEntry = useMemo<SessionAuditEntry | undefined>(() => {
    if (!activeTarget) return undefined;
    if (activeSession) {
      if (
        activeSessionTargetItem
        && activeSessionTargetItem.status?.value !== 'pending'
        && activeSessionTargetItem.scanned_at
      ) {
        const mappedResult = (activeSessionTargetItem.status?.value ?? 'pass').toUpperCase() as AuditResult;
        return {
          localId: `server-${activeSessionTargetItem.id}`,
          idempotencyKey: `server-${activeSessionTargetItem.id}`,
          target: activeTarget,
          result: mappedResult,
          remarks: activeSessionTargetItem.remarks ?? '',
          auditedAt: activeSessionTargetItem.scanned_at,
          syncStatus: 'synced',
        };
      }
      return undefined;
    }
    return sessionMapByTarget.get(targetKey(activeTarget));
  }, [activeSession, activeSessionTargetItem, activeTarget, sessionMapByTarget]);

  const scopeMismatchLocation = useMemo(() => {
    if (activeSession || !activeTarget || !scopeLocation) return null;
    if (activeTarget.location.trim().toLowerCase() === scopeLocation.trim().toLowerCase()) {
      return null;
    }
    return scopeLocation;
  }, [activeSession, activeTarget, scopeLocation]);

  const activeTargetId = activeTarget ? targetKey(activeTarget) : null;
  const cameraSupported = isCameraScannerSupported();

  // Metrics for top bar (Session mode vs Ad-hoc mode)
  const sessionStats = activeSessionSummary ?? activeSession;
  const combinedIssues = useMemo(
    () => [...reconciliation.issueEntries, ...reconciliation.outOfScopeEntries],
    [reconciliation.issueEntries, reconciliation.outOfScopeEntries],
  );

  // Grouped options for the Session Switcher Select
  const sessionSwitcherOptions = useMemo(() => {
    const groups: Array<{
      label: string;
      options: Array<{ value: number | 'adhoc'; label: string }>;
    }> = [];
    if (openSessions.length > 0) {
      groups.push({
        label: 'Open sessions',
        options: openSessions.map((s) => ({
          value: s.id,
          label: `${s.title} (${s.audited_count}/${s.expected_count})`,
        })),
      });
    }
    if (closedSessions.length > 0) {
      groups.push({
        label: 'Recent closed',
        options: closedSessions.slice(0, 12).map((s) => ({
          value: s.id,
          label: `${s.title} · ${formatSessionStatusLabel(s.status?.value, s.status?.label)}`,
        })),
      });
    }
    groups.push({
      label: 'Quick mode',
      options: [{ value: 'adhoc', label: 'Ad-hoc quick scan (no session)' }],
    });
    return groups;
  }, [closedSessions, openSessions]);

  const allowMissingForActiveTarget = Boolean(
    activeAllowMissing
      || activeInitialResult === 'MISSING'
      || (activeSession
        && activeSessionTargetItem?.membership?.value === 'expected'
        && activeTarget?.source === 'session'),
  );

  const handleChecklistSelect = useStableCallback(
    (item: AuditSessionItemRead, opts?: { initialResult?: AuditResult; initialRemarks?: string }) => {
      const cat = catalogByUid.get(item.resource_uid.toLowerCase());
      openTargetForInspection(sessionItemToTarget(item, cat), {
        initialResult: opts?.initialResult,
        initialRemarks: opts?.initialRemarks,
        allowMissing: item.membership?.value === 'expected',
      });
    },
  );
  const handleOmnibarSubmit = useStableCallback((value: string) => {
    void handleScanValue(value);
  });
  const handleOmnibarPick = useStableCallback((item: CatalogResource) => {
    setLastScan(item.sku || item.name);
    void selectTarget(catalogItemToTarget(item, 'typeahead'), false);
  });
  const handleOmnibarEscape = useStableCallback(() => {
    if (candidates.length === 0) return false;
    setCandidates([]);
    return true;
  });
  const handleOpenCamera = useCallback(() => {
    omnibarRef.current?.clear();
    setCameraOpen(true);
  }, []);
  const handleResetAdhocRun = useStableCallback(() => handleClearSession());
  const handleInspectCatalogItem = useStableCallback((item: CatalogResource, flagMissing: boolean) =>
    openTargetForInspection(
      catalogItemToTarget(item, 'checklist'),
      flagMissing
        ? { initialResult: 'MISSING', initialRemarks: 'Not found at expected location', allowMissing: true }
        : { allowMissing: true },
    ),
  );
  const handleInspectEntry = useStableCallback((entry: SessionAuditEntry) =>
    openTargetForInspection(entry.target, {
      initialResult: entry.result,
      initialRemarks: entry.remarks,
      allowMissing: true,
    }),
  );
  const handleRecordActiveTarget = useStableCallback(async (res: AuditResult, rem: string) => {
    if (activeTarget) await executeRecord(activeTarget, res, rem);
  });
  const handleClearActiveTarget = useStableCallback(() => {
    setActiveTarget(null);
    focusScanInput();
  });
  const handleStartSetupAudit = useStableCallback((info: ScanToStartSetupInfo) =>
    openStartModal({
      scopeKind: 'container',
      containerKind: info.containerKind,
      containerId: info.containerId,
    }),
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Inventory audit"
        description="Scan what is on site and check it against the records."
        wrapControls
        style={{ controls: { flex: '0 1 auto' } }}
        controls={(
          <AuditHeaderControls
            isOnline={isOnline}
            catalogStats={catalogStats}
            isSyncingCatalog={isSyncingCatalog}
            syncCatalog={syncCatalog}
            syncPagesLoaded={syncPagesLoaded}
            pendingQueue={pendingQueue}
            isFlushingQueue={isFlushingQueue}
            flushQueue={flushQueue}
            soundEnabled={soundEnabled}
            toggleSound={toggleSound}
          />
        )}
      />

      {!isOnline && (
        <InlineAlert
          variant="warning"
          title={`Offline — scanning ${catalogStats.total.toLocaleString()} cached items`}
        />
      )}

      <Tabs
        className={styles.tabs}
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'scanner' | 'log' | 'sync')}
        items={[
          {
            key: 'scanner',
            label: (
              <span className="lm-tab-label">
                <ScanBarcode size={14} aria-hidden="true" />
                <span>Scanner</span>
              </span>
            ),
            children: (
              <>
                {/* SESSION CONTROL STRIP (Active AuditSession vs Ad-hoc Quick Mode) */}
                {activeSession ? (
                  <AuditSessionBar
                    activeSession={activeSession}
                    setActiveSessionId={setActiveSessionId}
                    setActiveTarget={setActiveTarget}
                    sessionSwitcherOptions={sessionSwitcherOptions}
                    openStartModal={openStartModal}
                    sessionExportMenuItems={sessionExportMenuItems}
                    isActiveSessionOpen={isActiveSessionOpen}
                    setCompleteModalOpen={setCompleteModalOpen}
                    sessionOverflowMenuItems={sessionOverflowMenuItems}
                    sessionStats={sessionStats}
                  />
                ) : (
                  <AdhocScopeBar
                    isOnline={isOnline}
                    openStartModal={openStartModal}
                    allSessions={allSessions}
                    openSessions={openSessions}
                    setActiveSessionId={setActiveSessionId}
                    setActiveTarget={setActiveTarget}
                    sessionSwitcherOptions={sessionSwitcherOptions}
                    scopeLocation={scopeLocation}
                    setScopeLocation={setScopeLocation}
                    locationOptions={locationOptions}
                    scopeType={scopeType}
                    setScopeType={setScopeType}
                    reconciliation={reconciliation}
                    adHocExportMenuItems={adHocExportMenuItems}
                  />
                )}

                <div className={styles.scannerWorkspace}>
                  {/* LEFT COLUMN: Scanner Deck */}
                  <div className={styles.scannerDeck}>
                    <div className={styles.omnibarSection}>
                      <div className={styles.modeToolbar}>
                        <Segmented
                          disabled={isActiveSessionClosed || isRecording || isLookingUp}
                          className={styles.modeSegmented}
                          value={scanMode}
                          aria-label="Scan mode"
                          onChange={(val) => {
                            setScanMode(val as ScanMode);
                            if (val === 'rapid') {
                              setActiveTarget(null);
                              setCandidates([]);
                            }
                            focusScanInput();
                          }}
                          options={[
                            {
                              value: 'inspect',
                              label: (
                                <>
                                  <SlidersHorizontal size={14} aria-hidden="true" />
                                  <span>Inspect</span>
                                </>
                              ),
                            },
                            {
                              value: 'rapid',
                              label: (
                                <>
                                  <Zap size={14} aria-hidden="true" />
                                  <span>Rapid-Pass</span>
                                </>
                              ),
                            },
                          ]}
                        />

                        {isActiveSessionClosed ? (
                          <span className={styles.modeHint}>Read-only session</span>
                        ) : rapidPassMode ? (
                          <span className={styles.rapidChip}>
                            <Zap size={14} aria-hidden="true" />
                            Eligible exact matches automatically pass
                          </span>
                        ) : (
                          <span className={styles.modeHint}>Review each match before saving</span>
                        )}
                      </div>

                      <ScanOmnibar
                        handle={omnibarRef}
                        inputRef={scanInputRef}
                        inputId={SCAN_INPUT_ID}
                        catalog={catalog}
                        placeholder="Scan a code or search by SKU, label or name"
                        lastScan={lastScan}
                        flashTick={scanFlashTick}
                        isLookingUp={isLookingUp}
                        cameraSupported={cameraSupported}
                        busy={isRecording || isLookingUp || cameraOpen}
                        onSubmit={handleOmnibarSubmit}
                        onPick={handleOmnibarPick}
                        onEscape={handleOmnibarEscape}
                        onOpenCamera={handleOpenCamera}
                      />
                    </div>

                    <div className={styles.stageBody}>
                      {lookupError && (
                        <InlineAlert variant="error" title={lookupError} />
                      )}

                      {candidates.length > 0 && (
                        <ScanMatchList
                          candidates={candidates}
                          setCandidates={setCandidates}
                          focusScanInput={focusScanInput}
                          candidateIndex={candidateIndex}
                          setCandidateIndex={setCandidateIndex}
                          selectTarget={selectTarget}
                        />
                      )}

                      {(isLookingUp || isRecording) && !activeTarget ? (
                        <div className={styles.scanProgress} role="status">
                          <ScanBarcode size={20} aria-hidden="true" />
                          {isLookingUp ? 'Looking up resource…' : 'Saving audit…'}
                        </div>
                      ) : activeTarget ? (
                        <AuditTargetCard
                          key={`${targetKey(activeTarget)}-${activeInitialResult}-${activeInitialRemarks}-${allowMissingForActiveTarget}-${activeSession?.id ?? 'adhoc'}`}
                          target={activeTarget}
                          isOnline={isOnline}
                          isSubmitting={isRecording}
                          duplicateEntry={activeDuplicateEntry}
                          scopeMismatchLocation={scopeMismatchLocation}
                          sessionUnexpectedInfo={sessionUnexpectedInfo}
                          scanToStartSetup={scanToStartSetup}
                          onStartSetupAudit={handleStartSetupAudit}
                          allowMissingVerdict={allowMissingForActiveTarget}
                          isReadOnly={isActiveSessionClosed}
                          initialResult={activeInitialResult}
                          initialRemarks={activeInitialRemarks}
                          onRecord={handleRecordActiveTarget}
                          onClearTarget={handleClearActiveTarget}
                        />
                      ) : lookupError ? null : candidates.length === 0 && rapidPassMode && lastRapidEntry ? (
                        <RapidPassCard
                          lastRapidEntry={lastRapidEntry}
                          openTargetForInspection={openTargetForInspection}
                        />
                      ) : candidates.length === 0 ? (
                        <ScanStandby
                          rapidPassMode={rapidPassMode}
                          activeSession={activeSession}
                          isActiveSessionClosed={isActiveSessionClosed}
                          activeSessionSummary={activeSessionSummary}
                          reconciliation={reconciliation}
                          setScopeType={setScopeType}
                        />
                      ) : null}
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Session Tree/List Checklist OR Ad-hoc Checklist */}
                  {activeSession ? (
                    <SessionChecklistPanel
                      session={activeSession}
                      items={activeSessionItems}
                      isLoading={activeItemsQuery.isLoading}
                      activeTargetUid={activeTarget?.uid ?? null}
                      onSelectItem={handleChecklistSelect}
                    />
                  ) : (
                    <AdhocChecklistPanel
                      reconciliation={reconciliation}
                      issues={combinedIssues}
                      activeTargetKey={activeTargetId}
                      canReset={resolvedSessionEntries.length > 0}
                      onReset={handleResetAdhocRun}
                      onInspectCatalogItem={handleInspectCatalogItem}
                      onInspectEntry={handleInspectEntry}
                    />
                  )}
                </div>
              </>
            ),
          },
          {
            key: 'log',
            label: (
              <span className="lm-tab-label">
                <History size={14} aria-hidden="true" />
                <span>Audit log</span>
              </span>
            ),
            children: (
              <AuditLogTab
                onInspectResource={(name, type) => void handleInspectFromAuditLog(name, type)}
                onOpenSession={handleOpenSessionFromLog}
              />
            ),
          },
          {
            key: 'sync',
            label: (
              <span className="lm-tab-label">
                <CloudOff size={14} aria-hidden="true" />
                <span>Offline &amp; sync</span>
                {pendingQueue.length > 0 && (
                  <span className={styles.tabQueueCount}>{pendingQueue.length}</span>
                )}
              </span>
            ),
            children: (
              <AuditQueueTab
                pendingQueue={pendingQueue}
                catalogStats={catalogStats}
                isOnline={isOnline}
                isSyncingCatalog={isSyncingCatalog}
                syncPagesLoaded={syncPagesLoaded}
                isFlushingQueue={isFlushingQueue}
                onFlushQueue={() => flushQueue()}
                onRetryItem={retryQueuedAudit}
                onDiscardItem={discardQueuedAudit}
                onIncrementalSync={() => syncCatalog({ full: false })}
                onFullSync={() => syncCatalog({ full: true })}
                onClearCatalog={clearCatalog}
              />
            ),
          },
        ]}
      />

      <StartAuditSessionModal
        open={startModalOpen}
        catalog={catalog}
        sessions={allSessions}
        isOnline={isOnline}
        preset={startModalPreset}
        onClose={() => {
          setStartModalOpen(false);
          setStartModalPreset(null);
        }}
        onCreated={(session) => {
          setStartModalOpen(false);
          setStartModalPreset(null);
          setActiveSessionId(session.id);
          setActiveTarget(null);
          setActiveTab('scanner');
        }}
        onResumeSession={(sessionId) => {
          setStartModalOpen(false);
          setStartModalPreset(null);
          setActiveSessionId(sessionId);
          setActiveTarget(null);
          setActiveTab('scanner');
        }}
      />

      {activeSession && (
        <CompleteSessionModal
          open={completeModalOpen}
          session={activeSession}
          isCompleting={isCompletingSession}
          queuedScanCount={activeSessionQueuedCount}
          isSyncingQueue={isFlushingQueue}
          onSyncQueue={() => void flushQueue()}
          onClose={() => setCompleteModalOpen(false)}
          onConfirmComplete={handleCompleteSession}
          onExportFullCsv={handleExportSessionFull}
          onExportMissingCsv={handleExportSessionMissing}
          onStartFollowUp={(sid) =>
            openStartModal({
              scopeKind: 'custom',
              sourceSessionId: sid,
              title: `Follow-up: ${activeSession.title}`,
            })
          }
        />
      )}

      <CameraQrModal
        open={cameraOpen}
        rapidPassMode={rapidPassMode && !isActiveSessionClosed}
        onClose={() => setCameraOpen(false)}
        onDetected={handleScanValue}
      />
    </div>
  );
}
