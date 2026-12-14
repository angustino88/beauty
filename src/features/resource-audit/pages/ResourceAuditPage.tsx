import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Dropdown,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Tabs,
  Tooltip,
  type InputRef,
  type MenuProps,
} from 'antd';
import {
  AlertCircle,
  Ban,
  Camera,
  CheckCircle2,
  Clock,
  CloudCheck,
  CloudOff,
  Download,
  Flag,
  FolderTree,
  History,
  MoreHorizontal,
  Play,
  Plus,
  RefreshCw,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import dayjs from 'dayjs';
import { PageHeader } from '@/components/layout/PageHeader';
import type {
  AuditSessionItemRead,
  AuditSessionRead,
  ResourceLookupMatchRead,
} from '@/shared/api/generated/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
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
import { AuditResourceBadge, AuditResultBadge } from '../components/AuditBadges';
import { AuditLogTab } from '../components/AuditLogTab';
import { AuditQueueTab } from '../components/AuditQueueTab';
import {
  AuditTargetCard,
  type ScanToStartSetupInfo,
  type SessionUnexpectedInfo,
} from '../components/AuditTargetCard';
import { CameraQrModal } from '../components/CameraQrModal';
import { CompleteSessionModal } from '../components/CompleteSessionModal';
import { SessionChecklistPanel } from '../components/SessionChecklistPanel';
import {
  StartAuditSessionModal,
  type StartSessionPreset,
} from '../components/StartAuditSessionModal';
import { useAuditSync } from '../hooks/useAuditSync';
import { useUsbBarcodeScanner } from '../hooks/useUsbBarcodeScanner';
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  type AuditContainerKind,
  type AuditResult,
  type AuditableResourceType,
  type CatalogResource,
  type ResolvedAuditTarget,
  type SessionAuditEntry,
} from '../types';
import { playAuditFeedbackTone } from '../utils/auditFeedback';
import {
  formatAuditResultLabel,
  formatScopeKindLabel,
  formatSessionStatusLabel,
  normalizeAuditResourceType,
  sessionStatusTone,
} from '../utils/auditPresentation';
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
import { isNativeCameraScannerSupported } from '../utils/cameraSupport';
import {
  buildSessionAuditCsv,
  matchCatalogResources,
  parseScanPayload,
  resolveSessionSyncStatus,
  searchCatalogTypeahead,
} from '../utils/parseScanPayload';
import styles from './ResourceAuditPage.module.css';

const SCAN_INPUT_ID = 'lm-audit-scan-input';
const SOUND_PREF_KEY = 'lm:audit:sound';
const SESSION_STORAGE_KEY = 'lm:audit:session:v1';
const ACTIVE_SESSION_ID_KEY = 'lm:audit:activeSessionId:v1';
const MAX_STORED_SESSION_ENTRIES = 400;

type ScanMode = 'inspect' | 'rapid';
type ChecklistView = 'missing' | 'scanned' | 'issues';

function catalogItemToTarget(item: CatalogResource, matchKind?: string): ResolvedAuditTarget {
  return {
    uid: item.uid,
    id: item.id,
    sku: item.sku,
    name: item.name,
    resourceType: item.resourceType,
    serialNumber: item.serialNumber,
    status: item.status,
    condition: item.condition,
    location: item.location,
    expiresAt: item.expiresAt,
    source: 'catalog',
    matchKind,
  };
}

function sessionItemToTarget(
  item: AuditSessionItemRead,
  catalogItem?: CatalogResource,
): ResolvedAuditTarget {
  if (catalogItem) {
    return {
      ...catalogItemToTarget(catalogItem, 'session'),
      source: 'session',
    };
  }
  return {
    uid: item.resource_uid,
    id: item.resource_object_id,
    sku: item.expected_sku ?? '',
    name: item.expected_name ?? item.expected_sku ?? item.resource_uid.slice(0, 8),
    resourceType: normalizeAuditResourceType(item.resource_type?.value),
    serialNumber: item.expected_serial_number ?? '',
    status: '',
    condition: '',
    location: item.expected_location_path ?? '',
    expiresAt: null,
    source: 'session',
  };
}

function lookupMatchToTarget(match: ResourceLookupMatchRead): ResolvedAuditTarget {
  const resourceType = normalizeAuditResourceType(match.type?.value);
  return {
    uid: match.resource?.uid ?? null,
    id: match.resource?.id,
    sku: match.sku ?? '',
    name: match.resource?.name ?? match.sku ?? '',
    resourceType,
    serialNumber: '',
    status: '',
    condition: '',
    location: match.context ?? '',
    expiresAt: null,
    source: 'lookup',
    matchKind: match.match?.value,
  };
}

function targetKey(target: ResolvedAuditTarget): string {
  return (target.uid || target.sku || target.name).toLowerCase();
}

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

function downloadCsvFile(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Returns a callback with a stable identity that always invokes the latest `fn`.
 * Lets memoized children (checklist rows, item card) skip re-rendering on every keystroke/scan.
 */
function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}

export default function ResourceAuditPage() {
  const [activeTab, setActiveTab] = useState<'scanner' | 'log' | 'sync'>('scanner');
  const [scanInput, setScanInput] = useState('');
  const [scanInputFocused, setScanInputFocused] = useState(false);
  const [typeaheadIndex, setTypeaheadIndex] = useState(-1);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [scanMode, setScanMode] = useState<ScanMode>('inspect');

  // Ad-hoc local filters (used only when no tracked AuditSession is active)
  const [scopeLocation, setScopeLocation] = useState<string | undefined>(undefined);
  const [scopeType, setScopeType] = useState<AuditableResourceType | undefined>(undefined);
  const [checklistView, setChecklistView] = useState<ChecklistView>('missing');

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
        || Boolean(targetEl?.closest('.ant-modal, .ant-drawer'));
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

  // Searching the whole catalog per keystroke is the costliest part of typing; let React keep the
  // input responsive and compute suggestions at lower priority.
  const deferredScanInput = useDeferredValue(scanInput);
  const typeaheadMatches = useMemo(() => {
    if (!scanInputFocused) return [];
    return searchCatalogTypeahead(catalog, deferredScanInput, 6);
  }, [catalog, deferredScanInput, scanInputFocused]);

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
      setScanInput('');
      setTypeaheadIndex(-1);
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
      setTypeaheadIndex(-1);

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
        await executeRecord(target, 'PASS', '', { fromRapidPass: true });
        return;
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
      setScanInput('');
      setTypeaheadIndex(-1);
      setLookupError(null);
      setCandidates([]);

      const localMatch = matchCatalogResources(catalog, parsed, 10);
      if (localMatch.exact) {
        await selectTarget(catalogItemToTarget(localMatch.exact, localMatch.matchKind), true);
        return;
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
              || single.match?.value === 'name_exact';
            await selectTarget(lookupMatchToTarget(single), isExact);
            return;
          }
          if (matches.length > 1) {
            const exactServer = matches.find(
              (m) => m.match?.value === 'uid_exact' || m.match?.value === 'sku_exact',
            );
            if (exactServer) {
              await selectTarget(lookupMatchToTarget(exactServer), true);
              return;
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
            ? `${updated.missing_count} missing item${updated.missing_count === 1 ? '' : 's'} recorded in Audit Log.`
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
        'Already recorded scans remain in the Audit Log. Remaining pending items will NOT be marked as Missing.',
      okText: 'Cancel Session',
      okButtonProps: { danger: true },
      cancelText: 'Keep Open',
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
      label: `Full Inventory Report (${reconciliation.expectedTotal})`,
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
      label: `Missing Items Only (${reconciliation.missingCount})`,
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
      label: `Ad-hoc Scans (${resolvedSessionEntries.length})`,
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
          label: `Full Session Report (${activeSessionItems.length})`,
          disabled: activeSessionItems.length === 0,
          onClick: handleExportSessionFull,
        },
        {
          key: 'session-missing',
          label: `Pending / Missing Only (${activeSession.pending_count + activeSession.missing_count})`,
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
                label: 'Cancel Session',
                danger: true,
                icon: <Ban size={13} />,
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
                label: `Start Follow-up (${activeSession.missing_count + activeSession.fail_count})`,
                icon: <Play size={13} />,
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
          label: 'Switch to Ad-hoc Mode',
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
  const cameraSupported = isNativeCameraScannerSupported();

  // Metrics for top bar (Session mode vs Ad-hoc mode)
  const sessionStats = activeSessionSummary ?? activeSession;
  const sessionDenom = Math.max(1, sessionStats?.expected_count ?? 1);
  const sessionPassPct = ((sessionStats?.pass_count ?? 0) / sessionDenom) * 100;
  const sessionFailMissingPct =
    (((sessionStats?.fail_count ?? 0) + (sessionStats?.missing_count ?? 0)) / sessionDenom) * 100;
  const sessionWarnPct = ((sessionStats?.not_assessed_count ?? 0) / sessionDenom) * 100;

  const adHocDenom = Math.max(1, reconciliation.expectedTotal);
  const adHocPassPct = (reconciliation.passCount / adHocDenom) * 100;
  const adHocFailPct = (reconciliation.failCount / adHocDenom) * 100;
  const adHocWarnPct = (reconciliation.notAssessedCount / adHocDenom) * 100;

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
        label: 'Open Sessions',
        options: openSessions.map((s) => ({
          value: s.id,
          label: `${s.title} (${s.audited_count}/${s.expected_count})`,
        })),
      });
    }
    if (closedSessions.length > 0) {
      groups.push({
        label: 'Recent Closed',
        options: closedSessions.slice(0, 12).map((s) => ({
          value: s.id,
          label: `${s.title} · ${formatSessionStatusLabel(s.status?.value, s.status?.label)}`,
        })),
      });
    }
    groups.push({
      label: 'Quick Mode',
      options: [{ value: 'adhoc', label: 'Ad-hoc Quick Scan (no session)' }],
    });
    return groups;
  }, [closedSessions, openSessions]);

  const handleOmnibarKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (typeaheadMatches.length > 0) {
        event.preventDefault();
        setScanInput('');
        setTypeaheadIndex(-1);
        return;
      }
      if (candidates.length > 0) {
        event.preventDefault();
        setCandidates([]);
        return;
      }
    }

    if (typeaheadMatches.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setTypeaheadIndex((prev) => (prev + 1) % typeaheadMatches.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setTypeaheadIndex((prev) =>
        prev <= 0 ? typeaheadMatches.length - 1 : prev - 1,
      );
    } else if (event.key === 'Enter' && typeaheadIndex >= 0 && typeaheadIndex < typeaheadMatches.length) {
      event.preventDefault();
      const picked = typeaheadMatches[typeaheadIndex];
      void selectTarget(catalogItemToTarget(picked, 'typeahead'), false);
    }
  };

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
        title="Inventory Audit"
        wrapControls
        style={{ controls: { flex: '0 1 auto' } }}
        controls={(
          <div className={styles.headerControls}>
            <Tooltip
              title={
                isOnline
                  ? catalogStats.lastSyncAt
                    ? `Catalog synced ${dayjs(catalogStats.lastSyncAt).format('MMM D, HH:mm')} — click to refresh`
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
                  size={12}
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
                icon={soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                aria-label={soundEnabled ? 'Mute scanner sound' : 'Unmute scanner sound'}
                aria-pressed={soundEnabled}
                onClick={toggleSound}
              />
            </Tooltip>
          </div>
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
                  <div
                    className={styles.sessionBar}
                    role="region"
                    aria-label="Active audit session"
                    data-testid="active-session-bar"
                  >
                    <div className={styles.sessionBarHeader}>
                      <div className={styles.sessionBarLeft}>
                        <Select<number | 'adhoc'>
                          size="middle"
                          style={{ minWidth: 210, maxWidth: 290 }}
                          value={activeSession.id}
                          onChange={(val) => {
                            if (val === 'adhoc') {
                              setActiveSessionId(null);
                            } else {
                              setActiveSessionId(val);
                            }
                            setActiveTarget(null);
                          }}
                          options={sessionSwitcherOptions}
                          aria-label="Switch audit session"
                        />

                        <StatusBadge
                          fit
                          tone={sessionStatusTone(activeSession.status?.value)}
                          label={formatSessionStatusLabel(
                            activeSession.status?.value,
                            activeSession.status?.label,
                          )}
                          className={styles.compactStatusBadge}
                        />

                        <span className={styles.sessionScopeChip}>
                          <FolderTree size={11} aria-hidden="true" />
                          <span>
                            {formatScopeKindLabel(
                              activeSession.scope_kind?.value,
                              activeSession.scope_kind?.label,
                            )}
                          </span>
                        </span>
                      </div>

                      <div className={styles.sessionBarActions}>
                        <Tooltip title="Start another audit session">
                          <Button
                            size="middle"
                            icon={<Plus size={14} />}
                            onClick={() => openStartModal(null)}
                            aria-label="Start new audit session"
                          >
                            New
                          </Button>
                        </Tooltip>
                        <Dropdown menu={{ items: sessionExportMenuItems }} trigger={['click']}>
                          <Button size="middle" icon={<Download size={14} />}>
                            Export
                          </Button>
                        </Dropdown>

                        {isActiveSessionOpen ? (
                          <Button
                            size="middle"
                            type="primary"
                            icon={<CheckCircle2 size={14} />}
                            onClick={() => setCompleteModalOpen(true)}
                            data-testid="complete-session-btn"
                          >
                            Complete
                          </Button>
                        ) : activeSession.status?.value === 'completed'
                          && activeSession.missing_count + activeSession.fail_count > 0 ? (
                            <Button
                              size="middle"
                              type="primary"
                              icon={<Play size={14} />}
                              onClick={() =>
                                openStartModal({
                                  scopeKind: 'custom',
                                  sourceSessionId: activeSession.id,
                                  title: `Follow-up: ${activeSession.title}`,
                                })
                              }
                            >
                              Follow-up ({activeSession.missing_count + activeSession.fail_count})
                            </Button>
                          ) : null}

                        <Dropdown menu={{ items: sessionOverflowMenuItems }} trigger={['click']}>
                          <Button
                            size="middle"
                            icon={<MoreHorizontal size={15} />}
                            aria-label="Session options"
                          />
                        </Dropdown>
                      </div>
                    </div>

                    <div className={styles.sessionProgressRow}>
                      <div
                        className={styles.sessionProgressTrack}
                        role="progressbar"
                        aria-label="Session audit progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={sessionStats?.progress_pct ?? 0}
                      >
                        {sessionPassPct > 0 && (
                          <div className={styles.ratioSegPass} style={{ width: `${sessionPassPct}%` }} />
                        )}
                        {sessionFailMissingPct > 0 && (
                          <div className={styles.ratioSegFail} style={{ width: `${sessionFailMissingPct}%` }} />
                        )}
                        {sessionWarnPct > 0 && (
                          <div className={styles.ratioSegWarn} style={{ width: `${sessionWarnPct}%` }} />
                        )}
                      </div>

                      <div className={styles.sessionLegend}>
                        <span className={styles.sessionLegendItem}>
                          <span className={`${styles.legendDot} ${styles.legendDotPass}`} aria-hidden="true" />
                          <strong>{sessionStats?.pass_count ?? 0}</strong> Pass
                        </span>
                        <span className={styles.sessionLegendItem}>
                          <span className={`${styles.legendDot} ${styles.legendDotFail}`} aria-hidden="true" />
                          <strong>{sessionStats?.fail_count ?? 0}</strong> Fail
                        </span>
                        <span className={styles.sessionLegendItem}>
                          <span className={`${styles.legendDot} ${styles.legendDotFail}`} aria-hidden="true" />
                          <strong>{sessionStats?.missing_count ?? 0}</strong> Missing
                        </span>
                        {(sessionStats?.not_assessed_count ?? 0) > 0 && (
                          <span className={styles.sessionLegendItem}>
                            <span className={`${styles.legendDot} ${styles.legendDotWarn}`} aria-hidden="true" />
                            <strong>{sessionStats?.not_assessed_count ?? 0}</strong> N/A
                          </span>
                        )}
                        {isActiveSessionOpen && (
                          <span className={styles.sessionLegendItem}>
                            <span className={`${styles.legendDot} ${styles.legendDotPending}`} aria-hidden="true" />
                            <strong>{sessionStats?.pending_count ?? 0}</strong> Pending
                          </span>
                        )}
                        {(sessionStats?.unexpected_count ?? 0) > 0 && (
                          <span className={`${styles.sessionLegendItem} ${styles.sessionLegendExtra}`}>
                            <strong>{sessionStats?.unexpected_count ?? 0}</strong> Extra
                          </span>
                        )}
                      </div>

                      <span className={styles.sessionProgressLabel}>
                        <strong>{sessionStats?.audited_count ?? 0}</strong>/{sessionStats?.expected_count ?? 0}
                        <span className={styles.sessionProgressPct}>{sessionStats?.progress_pct ?? 0}%</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className={styles.summaryStrip}
                    role="region"
                    aria-label="Audit session and scope bar"
                    data-testid="adhoc-scope-bar"
                  >
                    <div className={styles.scopeControls}>
                      <Button
                        type="primary"
                        size="middle"
                        icon={<Play size={14} />}
                        disabled={!isOnline}
                        onClick={() => openStartModal(null)}
                        data-testid="open-start-session-btn"
                      >
                        Start Audit Session
                      </Button>

                      {allSessions.length > 0 && (
                        <Select<number>
                          size="middle"
                          style={{ minWidth: 185, maxWidth: 245 }}
                          placeholder={
                            openSessions.length > 0
                              ? `Resume open (${openSessions.length})`
                              : 'Recent sessions'
                          }
                          value={undefined}
                          onChange={(sid) => {
                            setActiveSessionId(sid);
                            setActiveTarget(null);
                          }}
                          options={sessionSwitcherOptions.filter((g) => g.label !== 'Quick Mode')}
                          aria-label="Resume existing audit session"
                        />
                      )}

                      <Select
                        allowClear
                        showSearch
                        size="middle"
                        style={{ minWidth: 165, maxWidth: 215 }}
                        placeholder="Quick location"
                        value={scopeLocation}
                        onChange={setScopeLocation}
                        options={locationOptions.map((loc) => ({
                          value: loc.value,
                          label: `${loc.value} (${loc.count})`,
                        }))}
                        aria-label="Filter ad-hoc view by location"
                      />
                      <Select
                        allowClear
                        size="middle"
                        style={{ width: 124 }}
                        placeholder="All types"
                        value={scopeType}
                        onChange={(val) => setScopeType(val as AuditableResourceType | undefined)}
                        options={AUDIT_RESOURCE_TYPE_OPTIONS.map((o) => ({
                          value: o.value,
                          label: o.label,
                        }))}
                        aria-label="Filter ad-hoc view by asset type"
                      />
                    </div>

                    <div className={styles.summaryMetrics}>
                      <div className={styles.metricGroup}>
                        <span className={styles.metricItem}>
                          <span className={`${styles.metricNum} ${styles.metricPass}`}>
                            {reconciliation.passCount}
                          </span>
                          <span>Verified</span>
                        </span>
                        <span className={styles.metricItem}>
                          <span
                            className={`${styles.metricNum} ${
                              reconciliation.issueCount > 0 ? styles.metricFail : ''
                            }`}
                          >
                            {reconciliation.issueCount}
                          </span>
                          <span>Issues</span>
                        </span>
                        <span className={styles.metricItem}>
                          <span
                            className={`${styles.metricNum} ${
                              reconciliation.missingCount > 0 ? styles.metricWarn : styles.metricPass
                            }`}
                          >
                            {reconciliation.missingCount}
                          </span>
                          <span>Unscanned</span>
                        </span>
                      </div>

                      <div className={styles.progressCompact}>
                        <div className={styles.progressTrack} aria-hidden="true">
                          {adHocPassPct > 0 && (
                            <div
                              className={styles.ratioSegPass}
                              style={{ width: `${adHocPassPct}%` }}
                            />
                          )}
                          {adHocFailPct > 0 && (
                            <div
                              className={styles.ratioSegFail}
                              style={{ width: `${adHocFailPct}%` }}
                            />
                          )}
                          {adHocWarnPct > 0 && (
                            <div
                              className={styles.ratioSegWarn}
                              style={{ width: `${adHocWarnPct}%` }}
                            />
                          )}
                        </div>
                        <span className={styles.progressLabel}>
                          {reconciliation.auditedCount}/{reconciliation.expectedTotal} (
                          {reconciliation.progressPct}%)
                        </span>
                      </div>

                      <Dropdown menu={{ items: adHocExportMenuItems }} trigger={['click']}>
                        <Button size="middle" icon={<Download size={14} />}>
                          Export
                        </Button>
                      </Dropdown>
                    </div>
                  </div>
                )}

                <div className={styles.scannerWorkspace}>
                  {/* LEFT COLUMN: Scanner Deck */}
                  <div className={styles.scannerDeck}>
                    <div className={styles.omnibarSection}>
                      <form
                        className={styles.scanForm}
                        onSubmit={(event) => {
                          event.preventDefault();
                          void handleScanValue(scanInput);
                        }}
                      >
                        <div className={styles.scanInputContainer}>
                          <div
                            key={scanFlashTick > 0 ? `flash-${scanFlashTick}` : 'idle'}
                            className={`${styles.scanInputBox} ${scanFlashTick > 0 ? styles.scanInputFlash : ''}`}
                          >
                            <Input
                              id={SCAN_INPUT_ID}
                              ref={scanInputRef}
                              size="large"
                              allowClear
                              autoComplete="off"
                              value={scanInput}
                              onFocus={() => setScanInputFocused(true)}
                              onBlur={() => {
                                window.setTimeout(() => setScanInputFocused(false), 140);
                              }}
                              onChange={(event) => {
                                setScanInput(event.target.value);
                                setTypeaheadIndex(-1);
                              }}
                              onKeyDown={handleOmnibarKeyDown}
                              prefix={(
                                <span className={styles.scanPrefixIcon}>
                                  <ScanBarcode size={17} aria-hidden="true" />
                                </span>
                              )}
                              suffix={
                                !scanInput && !scanInputFocused ? (
                                  <span className={styles.kbd} aria-hidden="true">/</span>
                                ) : undefined
                              }
                              placeholder={
                                activeSession
                                  ? 'Scan or search…'
                                  : 'Scan QR / barcode or search SKU…'
                              }
                              aria-label="Scan barcode or search by SKU, serial number, or name"
                            />
                          </div>
                        </div>

                        <Button
                          type="primary"
                          size="large"
                          htmlType="submit"
                          className={styles.scanActionBtn}
                          icon={<Search size={15} />}
                          loading={isLookingUp}
                        >
                          Lookup
                        </Button>

                        <Tooltip title={cameraSupported ? 'Camera scanner' : 'Requires Chrome or Edge'}>
                          <Button
                            size="large"
                            className={styles.scanActionBtn}
                            icon={<Camera size={15} />}
                            onClick={() => setCameraOpen(true)}
                          >
                            Camera
                          </Button>
                        </Tooltip>

                        {typeaheadMatches.length > 0 && (
                          <div className={styles.typeaheadMenu} role="listbox" aria-label="Suggestions">
                            {typeaheadMatches.map((item, idx) => (
                              <button
                                key={item.uid}
                                type="button"
                                role="option"
                                aria-selected={idx === typeaheadIndex}
                                className={`${styles.typeaheadItem} ${idx === typeaheadIndex ? styles.typeaheadItemActive : ''}`}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  void selectTarget(catalogItemToTarget(item, 'typeahead'), false);
                                }}
                              >
                                <div className={styles.typeaheadItemMain}>
                                  <span className={styles.typeaheadItemTitle}>
                                    {item.name || item.sku}
                                  </span>
                                  <span className={styles.typeaheadItemMeta}>
                                    <span className={styles.mono}>{item.sku || item.uid.slice(0, 8)}</span>
                                    {item.location ? ` · ${item.location}` : ''}
                                  </span>
                                </div>
                                <AuditResourceBadge type={item.resourceType} compact />
                              </button>
                            ))}
                          </div>
                        )}
                      </form>

                      <div className={styles.modeToolbar}>
                        <Segmented
                          size="small"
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
                                  <SlidersHorizontal size={12} aria-hidden="true" />
                                  <span>Inspect</span>
                                </>
                              ),
                            },
                            {
                              value: 'rapid',
                              label: (
                                <>
                                  <Zap size={12} aria-hidden="true" />
                                  <span>Rapid-Pass</span>
                                </>
                              ),
                            },
                          ]}
                        />

                        {rapidPassMode ? (
                          <span className={styles.rapidChip}>
                            <Zap size={12} aria-hidden="true" />
                            <span>
                              {activeSession
                                ? 'Auto-PASS in-scope items'
                                : 'Auto-PASS on scan'}
                            </span>
                          </span>
                        ) : (
                          <Tooltip title="USB / Bluetooth HID barcode scanners work anywhere on this tab">
                            <span className={styles.hidBadge}>
                              <span className={styles.hidDot} aria-hidden="true" />
                              <span>USB Ready</span>
                            </span>
                          </Tooltip>
                        )}
                      </div>
                    </div>

                    <div className={styles.stageBody}>
                      {lookupError && (
                        <InlineAlert variant="error" title={lookupError} />
                      )}

                      {candidates.length > 0 && (
                        <div aria-label="Matching resources">
                          <div className={styles.candidateHeader}>
                            <span className={styles.sectionEyebrow}>
                              Matches ({candidates.length})
                            </span>
                            <Button
                              size="small"
                              type="text"
                              onClick={() => {
                                setCandidates([]);
                                focusScanInput();
                              }}
                            >
                              Clear
                            </Button>
                          </div>
                          <div className={styles.candidateList}>
                            {candidates.map((item, index) => (
                              <button
                                key={targetKey(item)}
                                type="button"
                                className={`${styles.candidateButton} ${index === candidateIndex ? styles.candidateButtonActive : ''}`}
                                onMouseEnter={() => setCandidateIndex(index)}
                                onClick={() => void selectTarget(item, false)}
                              >
                                <div className={styles.candidateMeta}>
                                  <span className={styles.candidateTitle}>
                                    {item.name || item.sku}
                                  </span>
                                  <span className={styles.candidateSub}>
                                    <span className={styles.mono}>{item.sku || item.uid?.slice(0, 8)}</span>
                                    {item.location ? ` · ${item.location}` : ''}
                                  </span>
                                </div>
                                <AuditResourceBadge type={item.resourceType} compact />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeTarget ? (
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
                      ) : candidates.length === 0 && rapidPassMode && lastRapidEntry ? (
                        <div className={styles.rapidLastCard} data-testid="rapid-pass-hud">
                          <div className={styles.rapidLastIdentity}>
                            <span className={styles.rapidCheckIcon} aria-hidden="true">
                              <CheckCircle2 size={17} />
                            </span>
                            <div>
                              <div className={styles.rapidLastTitle}>
                                {lastRapidEntry.target.name || lastRapidEntry.target.sku}
                              </div>
                              <div className={styles.rapidLastMeta}>
                                <AuditResourceBadge type={lastRapidEntry.target.resourceType} compact />
                                <span className={styles.mono}>{lastRapidEntry.target.sku}</span>
                                {lastRapidEntry.target.location && (
                                  <span>· {lastRapidEntry.target.location}</span>
                                )}
                                <span>· {dayjs(lastRapidEntry.auditedAt).format('HH:mm:ss')}</span>
                              </div>
                            </div>
                          </div>
                          <Button
                            size="small"
                            onClick={() =>
                              openTargetForInspection(lastRapidEntry.target, {
                                initialResult: 'FAIL',
                              })
                            }
                          >
                            Edit
                          </Button>
                        </div>
                      ) : candidates.length === 0 ? (
                        <div className={styles.standbyMinimal}>
                          <span
                            className={`${styles.standbyIcon} ${rapidPassMode ? styles.standbyIconRapid : ''}`}
                            aria-hidden="true"
                          >
                            {rapidPassMode ? <Zap size={20} /> : <ScanBarcode size={20} />}
                          </span>
                          <h3 className={styles.standbyTitle}>
                            {activeSession
                              ? isActiveSessionClosed
                                ? `${activeSession.title} (${formatSessionStatusLabel(activeSession.status?.value)})`
                                : rapidPassMode
                                  ? `Rapid-Pass: ${activeSession.title}`
                                  : `Scanning: ${activeSession.title}`
                              : rapidPassMode
                                ? 'Ready for Rapid-Pass scan'
                                : 'Ready to scan'}
                          </h3>
                          <span className={styles.standbySub}>
                            {activeSession
                              ? isActiveSessionClosed
                                ? 'Select any item in the checklist to review its recorded audit'
                                : 'Scan a QR/barcode or pick an expected item from the checklist'
                              : 'Scan a label, scan a Room/Bench QR to audit its setup, or start a scoped session'}
                          </span>

                          {activeSession && activeSessionSummary?.by_type && activeSessionSummary.by_type.length > 0 ? (
                            <div className={styles.typeBreakdownGrid}>
                              {activeSessionSummary.by_type.map((bucket) => {
                                const audited = bucket.expected_count - bucket.pending_count;
                                return (
                                  <div
                                    key={bucket.resource_type?.value ?? 'other'}
                                    className={styles.typeBreakdownCard}
                                    style={{ cursor: 'default' }}
                                  >
                                    <div className={styles.typeBreakdownTop}>
                                      <AuditResourceBadge type={bucket.resource_type?.value} compact />
                                      <span className={styles.typeBreakdownCounts}>
                                        {audited}/{bucket.expected_count}
                                      </span>
                                    </div>
                                    <span className={styles.typeBreakdownMissing}>
                                      {bucket.missing_count > 0
                                        ? `${bucket.missing_count} missing`
                                        : bucket.pending_count === 0
                                          ? 'Complete'
                                          : `${bucket.pending_count} pending`}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : !activeSession && reconciliation.byType.length > 0 ? (
                            <div className={styles.typeBreakdownGrid}>
                              {reconciliation.byType.map((bucket) => (
                                <button
                                  key={bucket.resourceType}
                                  type="button"
                                  className={styles.typeBreakdownCard}
                                  onClick={() =>
                                    setScopeType((cur) =>
                                      cur === bucket.resourceType ? undefined : bucket.resourceType,
                                    )
                                  }
                                >
                                  <div className={styles.typeBreakdownTop}>
                                    <AuditResourceBadge type={bucket.resourceType} compact />
                                    <span className={styles.typeBreakdownCounts}>
                                      {bucket.audited}/{bucket.expected}
                                    </span>
                                  </div>
                                  <span className={styles.typeBreakdownMissing}>
                                    {bucket.missing === 0
                                      ? 'Complete'
                                      : `${bucket.missing} unscanned`}
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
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
                    <aside className={styles.checklistRail} aria-label="Inventory checklist">
                      <div className={styles.checklistHeader}>
                        <div className={styles.checklistTopRow}>
                          <h3 className={styles.checklistTitle}>Inventory Checklist</h3>
                          <Popconfirm
                            title="Reset ad-hoc run?"
                            description="Server audit records are kept."
                            okText="Reset"
                            onConfirm={handleClearSession}
                            disabled={resolvedSessionEntries.length === 0}
                          >
                            <Tooltip title="Reset ad-hoc run">
                              <Button
                                size="small"
                                type="text"
                                icon={<Trash2 size={13} />}
                                aria-label="Reset current audit run"
                                disabled={resolvedSessionEntries.length === 0}
                              />
                            </Tooltip>
                          </Popconfirm>
                        </div>

                        <Segmented
                          block
                          size="small"
                          value={checklistView}
                          onChange={(val) => setChecklistView(val as ChecklistView)}
                          options={[
                            { value: 'missing', label: `Pending (${reconciliation.missingCount})` },
                            { value: 'scanned', label: `Scanned (${reconciliation.auditedCount})` },
                            { value: 'issues', label: `Issues (${combinedIssues.length})` },
                          ]}
                        />
                      </div>

                      {checklistView === 'missing' && (
                        reconciliation.expectedTotal === 0 ? (
                          <div className={styles.checklistEmpty}>
                            <span>No items in scope</span>
                          </div>
                        ) : reconciliation.missingItems.length === 0 ? (
                          <div className={styles.checklistComplete}>
                            <CheckCircle2 size={16} aria-hidden="true" />
                            <span>All {reconciliation.expectedTotal} items audited</span>
                          </div>
                        ) : (
                          <div className={styles.checklistList}>
                            {reconciliation.missingItems.map((item) => {
                              const selected = activeTargetId === item.uid.toLowerCase();
                              return (
                                <div
                                  key={item.uid}
                                  className={`${styles.checklistRow} ${selected ? styles.checklistRowSelected : ''}`}
                                >
                                  <button
                                    type="button"
                                    className={styles.checklistRowMain}
                                    onClick={() =>
                                      openTargetForInspection(catalogItemToTarget(item, 'checklist'), {
                                        allowMissing: true,
                                      })
                                    }
                                  >
                                    <span className={styles.checklistRowTitle}>
                                      {item.name || item.sku}
                                    </span>
                                    <span className={styles.checklistRowSub}>
                                      <span className={styles.mono}>{item.sku || item.uid.slice(0, 8)}</span>
                                      {item.location ? ` · ${item.location}` : ''}
                                    </span>
                                  </button>
                                  <div className={styles.checklistRowRight}>
                                    <AuditResourceBadge type={item.resourceType} compact />
                                    <Tooltip title="Flag as Missing">
                                      <Button
                                        size="small"
                                        type="text"
                                        danger
                                        icon={<Flag size={13} />}
                                        aria-label={`Flag ${item.name || item.sku} as missing`}
                                        onClick={() =>
                                          openTargetForInspection(catalogItemToTarget(item, 'checklist'), {
                                            initialResult: 'MISSING',
                                            initialRemarks: 'Not found at expected location',
                                            allowMissing: true,
                                          })
                                        }
                                      />
                                    </Tooltip>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )
                      )}

                      {checklistView === 'scanned' && (
                        reconciliation.auditedEntries.length === 0 ? (
                          <div className={styles.checklistEmpty}>
                            <span>No scanned items yet</span>
                          </div>
                        ) : (
                          <div className={styles.checklistList}>
                            {reconciliation.auditedEntries.map((entry) => {
                              const selected = activeTargetId === targetKey(entry.target);
                              return (
                                <div
                                  key={entry.localId}
                                  className={`${styles.checklistRow} ${selected ? styles.checklistRowSelected : ''}`}
                                >
                                  <button
                                    type="button"
                                    className={styles.checklistRowMain}
                                    onClick={() =>
                                      openTargetForInspection(entry.target, {
                                        initialResult: entry.result,
                                        initialRemarks: entry.remarks,
                                        allowMissing: true,
                                      })
                                    }
                                  >
                                    <span className={styles.checklistRowTitle}>
                                      {entry.target.name || entry.target.sku}
                                    </span>
                                    <span className={styles.checklistRowSub}>
                                      <span className={styles.mono}>
                                        {entry.target.sku || entry.target.uid?.slice(0, 8)}
                                      </span>
                                      {' · '}
                                      {dayjs(entry.auditedAt).format('HH:mm:ss')}
                                    </span>
                                  </button>
                                  <div className={styles.checklistRowRight}>
                                    {entry.syncStatus === 'queued' ? (
                                      <Tooltip title="Queued offline">
                                        <Clock size={12} className={styles.syncIconQueued} aria-label="Queued" />
                                      </Tooltip>
                                    ) : entry.syncStatus === 'error' ? (
                                      <Tooltip title={entry.errorMessage || 'Sync error'}>
                                        <AlertCircle size={12} className={styles.syncIconError} aria-label="Error" />
                                      </Tooltip>
                                    ) : (
                                      <CloudCheck size={12} className={styles.syncIconSynced} aria-hidden="true" />
                                    )}
                                    <AuditResultBadge result={entry.result} compact />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )
                      )}

                      {checklistView === 'issues' && (
                        combinedIssues.length === 0 ? (
                          <div className={styles.checklistEmpty}>
                            <span>No issues recorded</span>
                          </div>
                        ) : (
                          <div className={styles.checklistList}>
                            {combinedIssues.map((entry) => {
                              const selected = activeTargetId === targetKey(entry.target);
                              const isOutOfScope = reconciliation.outOfScopeEntries.some(
                                (e) => e.localId === entry.localId,
                              );
                              return (
                                <div
                                  key={entry.localId}
                                  className={`${styles.checklistRow} ${selected ? styles.checklistRowSelected : ''}`}
                                >
                                  <button
                                    type="button"
                                    className={styles.checklistRowMain}
                                    onClick={() =>
                                      openTargetForInspection(entry.target, {
                                        initialResult: entry.result,
                                        initialRemarks: entry.remarks,
                                        allowMissing: true,
                                      })
                                    }
                                  >
                                    <span className={styles.checklistRowTitle}>
                                      {entry.target.name || entry.target.sku}
                                    </span>
                                    <span className={styles.checklistRowSub}>
                                      {isOutOfScope
                                        ? `Outside scope · ${entry.target.location || 'Unassigned'}`
                                        : entry.remarks || entry.target.sku}
                                    </span>
                                  </button>
                                  <div className={styles.checklistRowRight}>
                                    <AuditResultBadge result={entry.result} compact />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )
                      )}
                    </aside>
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
                <span>Audit Log</span>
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
                <span>Offline &amp; Sync</span>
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
        rapidPassMode={rapidPassMode}
        onClose={() => setCameraOpen(false)}
        onDetected={(raw, { keepOpen }) => {
          if (!keepOpen) {
            setCameraOpen(false);
          }
          void handleScanValue(raw);
        }}
      />
    </div>
  );
}
