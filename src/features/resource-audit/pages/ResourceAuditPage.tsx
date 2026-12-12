import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Input,
  Popconfirm,
  Segmented,
  Space,
  Tabs,
  Tooltip,
  type InputRef,
} from 'antd';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CloudCheck,
  CloudOff,
  Database,
  Download,
  History,
  Keyboard,
  RefreshCw,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  Usb,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import dayjs from 'dayjs';
import { PageHeader } from '@/components/layout/PageHeader';
import type { ResourceLookupMatchRead } from '@/shared/api/generated/api';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { useLazyLookupAuditResourcesQuery } from '../api';
import { AuditResourceBadge, AuditResultBadge } from '../components/AuditBadges';
import { AuditLogTab } from '../components/AuditLogTab';
import { AuditQueueTab } from '../components/AuditQueueTab';
import { AuditTargetCard } from '../components/AuditTargetCard';
import { CameraQrModal } from '../components/CameraQrModal';
import { useAuditSync } from '../hooks/useAuditSync';
import { useUsbBarcodeScanner } from '../hooks/useUsbBarcodeScanner';
import type {
  AuditResult,
  AuditableResourceType,
  CatalogResource,
  ResolvedAuditTarget,
  SessionAuditEntry,
} from '../types';
import { playAuditFeedbackTone } from '../utils/auditFeedback';
import { formatAuditResultLabel } from '../utils/auditPresentation';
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
const MAX_STORED_SESSION_ENTRIES = 400;

type SessionFilter = 'ALL' | AuditResult;
type ScanMode = 'inspect' | 'rapid';

interface InlineFeedbackState {
  tone: 'success' | 'warning' | 'danger';
  message: string;
  entry?: SessionAuditEntry;
}

function catalogItemToTarget(item: CatalogResource, matchKind?: string): ResolvedAuditTarget {
  return {
    uid: item.uid,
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

function lookupMatchToTarget(match: ResourceLookupMatchRead): ResolvedAuditTarget {
  const rawType = (match.type?.value ?? '').toLowerCase();
  const resourceType: AuditableResourceType | 'unknown' =
    rawType === 'equipment'
    || rawType === 'bench'
    || rawType === 'station'
    || rawType === 'room'
    || rawType === 'license'
      ? rawType
      : 'unknown';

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

export default function ResourceAuditPage() {
  const [activeTab, setActiveTab] = useState<'scanner' | 'log' | 'sync'>('scanner');
  const [scanInput, setScanInput] = useState('');
  const [scanInputFocused, setScanInputFocused] = useState(false);
  const [typeaheadIndex, setTypeaheadIndex] = useState(-1);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [scanMode, setScanMode] = useState<ScanMode>('inspect');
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
  const [candidates, setCandidates] = useState<ResolvedAuditTarget[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [sessionEntries, setSessionEntries] = useState<SessionAuditEntry[]>(() => loadStoredSession());
  const [sessionFilter, setSessionFilter] = useState<SessionFilter>('ALL');
  const [inlineFeedback, setInlineFeedback] = useState<InlineFeedbackState | null>(null);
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

  // Persist active session run in sessionStorage so accidental refreshes preserve progress & CSV export.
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

  // Auto-hydrate the offline catalog silently on first visit so USB scans resolve locally in <1ms.
  useEffect(() => {
    if (!isStorageReady || autoSyncedOnceRef.current) return;
    autoSyncedOnceRef.current = true;
    if (isOnline && catalog.length === 0) {
      void syncCatalog({ silent: true });
    }
  }, [isStorageReady, isOnline, catalog.length, syncCatalog]);

  useEffect(() => {
    if (activeTab === 'scanner' && !cameraOpen && !activeTarget) {
      focusScanInput();
    }
  }, [activeTab, cameraOpen, activeTarget, focusScanInput]);

  // Global `/` shortcut jumps straight to the scanner omnibar
  useEffect(() => {
    if (activeTab !== 'scanner' || cameraOpen) return () => undefined;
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
  }, [activeTab, cameraOpen]);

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

  // Reflect live outbox flush transitions in session entries immediately
  const resolvedSessionEntries = useMemo<SessionAuditEntry[]>(
    () =>
      sessionEntries.map((entry) => {
        const liveStatus = resolveSessionSyncStatus(entry, pendingKeys);
        return liveStatus === entry.syncStatus ? entry : { ...entry, syncStatus: liveStatus };
      }),
    [pendingKeys, sessionEntries],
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

  const typeaheadMatches = useMemo(() => {
    if (!scanInputFocused) return [];
    return searchCatalogTypeahead(catalog, scanInput, 6);
  }, [catalog, scanInput, scanInputFocused]);

  const openTargetForInspection = useCallback(
    (
      target: ResolvedAuditTarget,
      options: { initialResult?: AuditResult; initialRemarks?: string } = {},
    ) => {
      setActiveInitialResult(options.initialResult ?? 'PASS');
      setActiveInitialRemarks(options.initialRemarks ?? '');
      setActiveTarget(target);
      setCandidates([]);
      setLookupError(null);
      setInlineFeedback(null);
      setScanInput('');
      setTypeaheadIndex(-1);
      // Blur scan bar so [1]/[2]/[3]/[Esc] shortcuts work immediately on the inspection card;
      // global USB HID barcode bursts still capture cleanly via useUsbBarcodeScanner.
      blurScanInput();
    },
    [blurScanInput],
  );

  // Auto-clear ephemeral success/warning inline feedback after 5s so stale notices don't linger
  useEffect(() => {
    if (!inlineFeedback || inlineFeedback.tone === 'danger') return () => undefined;
    const timer = window.setTimeout(() => setInlineFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [inlineFeedback]);

  const executeRecord = useCallback(
    async (
      target: ResolvedAuditTarget,
      result: AuditResult,
      remarks: string,
      options: { fromRapidPass?: boolean } = {},
    ) => {
      setIsRecording(true);
      try {
        const outcome = await recordAudit(target, result, remarks);
        const entry: SessionAuditEntry = {
          localId: outcome.idempotencyKey,
          idempotencyKey: outcome.idempotencyKey,
          serverId: outcome.serverId,
          target,
          result,
          remarks: remarks.trim(),
          auditedAt: outcome.auditedAt,
          syncStatus: outcome.syncStatus,
          errorMessage: outcome.errorMessage,
        };
        setSessionEntries((prev) => [entry, ...prev]);

        if (outcome.syncStatus === 'error') {
          playAuditFeedbackTone('error', soundEnabled);
          setInlineFeedback({
            tone: 'danger',
            message: outcome.errorMessage || `Could not record audit for ${target.name || target.sku}.`,
          });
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
          setInlineFeedback({
            tone: 'warning',
            message: `Queued offline (${resultLabel}) — ${assetTitle}`,
            entry,
          });
          notify.warning(`Queued offline: ${resultLabel}`, {
            key: 'audit-scan-feedback',
            duration: 3200,
            description: `${assetTitle} will sync automatically when back online.`,
            code: target.sku || undefined,
          });
        } else {
          setInlineFeedback({
            tone: 'success',
            message: `Recorded ${resultLabel} — ${assetTitle}`,
            entry,
          });
          // Coalesce rapid scan confirmations onto a single toast key so toasts never stack over controls.
          notify.success(`Audit recorded: ${resultLabel}`, {
            key: 'audit-scan-feedback',
            duration: 2400,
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
    [recordAudit, soundEnabled, focusScanInput],
  );

  const selectTarget = useCallback(
    async (target: ResolvedAuditTarget, allowRapidPass: boolean) => {
      setLookupError(null);
      setCandidates([]);
      setTypeaheadIndex(-1);
      const existing = sessionMapByTarget.get(targetKey(target));

      if (allowRapidPass && rapidPassMode && !existing) {
        await executeRecord(target, 'PASS', '', { fromRapidPass: true });
        return;
      }

      openTargetForInspection(target);
      if (existing) {
        playAuditFeedbackTone('duplicate', soundEnabled);
      } else {
        playAuditFeedbackTone('scan', soundEnabled);
      }
    },
    [executeRecord, openTargetForInspection, rapidPassMode, sessionMapByTarget, soundEnabled],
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

      // 1. Instant local offline catalog lookup (< 1ms)
      const localMatch = matchCatalogResources(catalog, parsed, 10);
      if (localMatch.exact) {
        await selectTarget(catalogItemToTarget(localMatch.exact, localMatch.matchKind), true);
        return;
      }

      // 2. Live server lookup fallback when online (catches newly created resources not yet synced)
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
            setLookupError(
              getApiErrorMessage(error, `Could not look up "${parsed.value}".`),
            );
            return;
          }
        } finally {
          setIsLookingUp(false);
        }
      }

      // 3. Partial local catalog candidates (for manual search terms)
      if (localMatch.candidates.length > 0) {
        playAuditFeedbackTone('scan', soundEnabled);
        setActiveTarget(null);
        setCandidateIndex(0);
        setCandidates(localMatch.candidates.map((item) => catalogItemToTarget(item, 'partial')));
        return;
      }

      // 4. Not found in catalog or server
      playAuditFeedbackTone('error', soundEnabled);
      setActiveTarget(null);
      setLookupError(
        isOnline
          ? `No resource matched "${parsed.value}". Verify the QR/barcode sticker or refresh the catalog.`
          : `No offline catalog entry matched "${parsed.value}". Sync the catalog when online or verify the SKU.`,
      );
      focusScanInput();
    },
    [catalog, focusScanInput, isOnline, selectTarget, soundEnabled, triggerLookup],
  );

  // Global USB HID keyboard-wedge scanner capture whenever the Scanner tab is active
  useUsbBarcodeScanner({
    enabled: activeTab === 'scanner' && !cameraOpen,
    onScan: (code) => {
      void handleScanValue(code);
    },
    dedicatedInputId: SCAN_INPUT_ID,
  });

  // Allow Audit Log rows to open directly in the Scanner tab for re-auditing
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

  const sessionStats = useMemo(() => {
    let pass = 0;
    let fail = 0;
    let notAssessed = 0;
    const uniqueTargets = new Set<string>();
    for (const entry of resolvedSessionEntries) {
      uniqueTargets.add(targetKey(entry.target));
      if (entry.result === 'PASS') pass += 1;
      else if (entry.result === 'FAIL') fail += 1;
      else notAssessed += 1;
    }
    return {
      total: resolvedSessionEntries.length,
      uniqueCount: uniqueTargets.size,
      pass,
      fail,
      notAssessed,
    };
  }, [resolvedSessionEntries]);

  const filteredSessionEntries = useMemo(() => {
    if (sessionFilter === 'ALL') return resolvedSessionEntries;
    return resolvedSessionEntries.filter((entry) => entry.result === sessionFilter);
  }, [resolvedSessionEntries, sessionFilter]);

  const handleExportSessionCsv = () => {
    if (resolvedSessionEntries.length === 0) return;
    const csv = buildSessionAuditCsv(resolvedSessionEntries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `labmango-audit-session-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify.success('Session CSV exported', {
      key: 'audit-export',
      description: `${resolvedSessionEntries.length} audit ${resolvedSessionEntries.length === 1 ? 'record' : 'records'} downloaded.`,
    });
  };

  const handleClearSession = () => {
    setSessionEntries([]);
    setSessionFilter('ALL');
    setLastRapidEntry(null);
    setInlineFeedback(null);
  };

  const activeDuplicateEntry = activeTarget
    ? sessionMapByTarget.get(targetKey(activeTarget))
    : undefined;

  const activeTargetId = activeTarget ? targetKey(activeTarget) : null;
  const cameraSupported = isNativeCameraScannerSupported();

  const passPct = sessionStats.total > 0 ? (sessionStats.pass / sessionStats.total) * 100 : 0;
  const failPct = sessionStats.total > 0 ? (sessionStats.fail / sessionStats.total) * 100 : 0;
  const warnPct = sessionStats.total > 0 ? (sessionStats.notAssessed / sessionStats.total) * 100 : 0;
  const catalogCoveragePct =
    catalogStats.total > 0
      ? Math.min(100, Math.round((sessionStats.uniqueCount / catalogStats.total) * 1000) / 10)
      : null;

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

  const handleFlushQueue = useCallback(async () => {
    const res = await flushQueue();
    if (res.synced > 0) {
      setInlineFeedback(null);
    }
    return res;
  }, [flushQueue]);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Inventory Audit"
        description="Verify equipment, benches, stations, rooms, and licenses with USB or camera scanners."
        wrapControls
        style={{ controls: { flex: '0 1 auto' } }}
        controls={(
          <div className={styles.headerControls}>
            <Tooltip
              title={
                isOnline
                  ? catalogStats.lastSyncAt
                    ? `Offline catalog synced ${dayjs(catalogStats.lastSyncAt).format('MMM D, HH:mm:ss')} — click to refresh`
                    : 'Click to download auditable catalog for instant offline scanning'
                  : `Offline mode — ${catalogStats.total.toLocaleString()} resources cached locally`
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
                    : catalogStats.total > 0
                      ? `${catalogStats.total.toLocaleString()} cached`
                      : 'Sync catalog'}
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
                onClick={() => void handleFlushQueue()}
              >
                Sync {pendingQueue.length} queued
              </Button>
            )}

            <Tooltip title={soundEnabled ? 'Mute scanner audio cues' : 'Enable scanner audio cues'}>
              <Button
                size="middle"
                icon={soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                aria-label={soundEnabled ? 'Mute scanner audio cues' : 'Enable scanner audio cues'}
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
          title="Offline mode active — USB scanning continues normally"
          description={
            catalogStats.total > 0
              ? `Matching against ${catalogStats.total.toLocaleString()} cached resources. Recorded audits are queued locally and sync automatically when connection returns.`
              : 'No offline catalog is cached on this device yet. Reconnect and sync once to enable offline lookups.'
          }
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
              <div className={styles.scannerWorkspace}>
                {/* LEFT COLUMN: Scanner Deck + Active Inspection Stage */}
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
                              // Delay blur slightly so mousedown/click on a typeahead option fires first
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
                                <span className={styles.scanSuffixHint} aria-hidden="true">
                                  <span className={styles.kbd}>/</span>
                                </span>
                              ) : undefined
                            }
                            placeholder="Scan QR / barcode, SKU, or serial…"
                            aria-label="Scan barcode or search by SKU, serial number, asset name, or UID"
                            aria-expanded={typeaheadMatches.length > 0}
                            aria-autocomplete="list"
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

                      <Tooltip
                        title={
                          cameraSupported
                            ? 'Open device camera QR & barcode scanner'
                            : 'Native camera BarcodeDetector requires Chrome or Edge'
                        }
                      >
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
                        <div
                          className={styles.typeaheadMenu}
                          role="listbox"
                          aria-label="Instant catalog suggestions"
                        >
                          <div className={styles.typeaheadHeader}>
                            <span>Cached catalog matches</span>
                            <span>↑↓ · ↵ select</span>
                          </div>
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
                                  {item.serialNumber ? ` · SN ${item.serialNumber}` : ''}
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
                      <div className={styles.modeToolbarLeft}>
                        <Segmented
                          size="small"
                          className={styles.modeSegmented}
                          value={scanMode}
                          aria-label="Scanner capture mode"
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
                          <span className={styles.rapidNotice}>
                            <Zap size={12} aria-hidden="true" />
                            <span>Auto-PASS on new scans · Duplicates pause for review</span>
                          </span>
                        ) : (
                          <span className={`${styles.hidSignal} ${styles.hidSignalActive}`}>
                            <span className={styles.hidDot} aria-hidden="true" />
                            <Usb size={13} aria-hidden="true" />
                            <span>USB HID listener active anywhere on this tab</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Subtle inline confirmation strip — suppressed when Rapid-Pass HUD already shows the confirmation */}
                  {inlineFeedback && !(rapidPassMode && lastRapidEntry && !activeTarget) && (
                    <div
                      role="status"
                      className={`${styles.feedbackStrip} ${
                        inlineFeedback.tone === 'success'
                          ? styles.feedbackStripSuccess
                          : inlineFeedback.tone === 'warning'
                            ? styles.feedbackStripWarning
                            : styles.feedbackStripDanger
                      }`}
                    >
                      <div className={styles.feedbackStripLeft}>
                        {inlineFeedback.tone === 'success' ? (
                          <CheckCircle2 size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
                        ) : (
                          <AlertCircle size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
                        )}
                        <span className={styles.feedbackStripText}>
                          <strong>{inlineFeedback.message}</strong>
                          {inlineFeedback.entry?.target.sku ? (
                            <span className={styles.mono} style={{ marginInlineStart: 8, opacity: 0.85 }}>
                              {inlineFeedback.entry.target.sku}
                            </span>
                          ) : null}
                        </span>
                      </div>

                      <div className={styles.feedbackStripActions}>
                        {inlineFeedback.entry && !activeTarget && (
                          <Button
                            size="small"
                            type="text"
                            style={{ fontSize: 12, height: 24, paddingInline: 8, color: 'inherit' }}
                            onClick={() => {
                              if (!inlineFeedback.entry) return;
                              openTargetForInspection(inlineFeedback.entry.target, {
                                initialResult: inlineFeedback.entry.result,
                                initialRemarks: inlineFeedback.entry.remarks,
                              });
                            }}
                          >
                            Inspect / Re-audit
                          </Button>
                        )}
                        <Button
                          size="small"
                          type="text"
                          icon={<X size={13} />}
                          aria-label="Dismiss status notice"
                          style={{ width: 22, height: 22, color: 'inherit' }}
                          onClick={() => setInlineFeedback(null)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Central Contextual Stage */}
                  <div className={styles.stageBody}>
                    {lookupError && (
                      <InlineAlert
                        variant="error"
                        title="Resource not found"
                        description={lookupError}
                      />
                    )}

                    {candidates.length > 0 && (
                      <div className={styles.candidateSection} aria-label="Matching resources">
                        <div className={styles.candidateHeader}>
                          <span className={styles.sectionEyebrow}>
                            Select matching resource ({candidates.length})
                          </span>
                          <Button
                            size="small"
                            type="text"
                            onClick={() => {
                              setCandidates([]);
                              focusScanInput();
                            }}
                          >
                            Clear results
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
                                  {item.serialNumber ? <span>· SN {item.serialNumber}</span> : null}
                                  {item.location ? <span>· {item.location}</span> : null}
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
                        key={`${targetKey(activeTarget)}-${activeInitialResult}-${activeInitialRemarks}`}
                        target={activeTarget}
                        isOnline={isOnline}
                        isSubmitting={isRecording}
                        duplicateEntry={activeDuplicateEntry}
                        initialResult={activeInitialResult}
                        initialRemarks={activeInitialRemarks}
                        onRecord={(res, rem) => executeRecord(activeTarget, res, rem)}
                        onClearTarget={() => {
                          setActiveTarget(null);
                          focusScanInput();
                        }}
                      />
                    ) : candidates.length === 0 && rapidPassMode && lastRapidEntry ? (
                      <div className={styles.rapidLastCard} data-testid="rapid-pass-hud">
                        <div className={styles.rapidLastTop}>
                          <div className={styles.rapidLastIdentity}>
                            <span className={styles.rapidCheckIcon} aria-hidden="true">
                              <CheckCircle2 size={18} />
                            </span>
                            <div>
                              <div className={styles.rapidLastTitle}>
                                {lastRapidEntry.target.name || lastRapidEntry.target.sku}
                              </div>
                              <div className={styles.rapidLastMeta}>
                                <AuditResourceBadge type={lastRapidEntry.target.resourceType} compact />
                                {lastRapidEntry.target.sku && (
                                  <span className={styles.mono}>{lastRapidEntry.target.sku}</span>
                                )}
                                {lastRapidEntry.target.location && (
                                  <span>· {lastRapidEntry.target.location}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <Space size={6}>
                            <Button
                              size="small"
                              onClick={() =>
                                openTargetForInspection(lastRapidEntry.target, {
                                  initialResult: 'FAIL',
                                })
                              }
                            >
                              Flag issue / Edit
                            </Button>
                          </Space>
                        </div>

                        <div className={styles.rapidLastFooter}>
                          <span>
                            Auto-recorded <strong>Pass</strong> at{' '}
                            <span className={styles.mono}>
                              {dayjs(lastRapidEntry.auditedAt).format('HH:mm:ss')}
                            </span>{' '}
                            · Pull trigger for next asset
                          </span>
                          <span>
                            {resolveSessionSyncStatus(lastRapidEntry, pendingKeys) === 'queued'
                              ? 'Queued offline'
                              : 'Synced to server'}
                          </span>
                        </div>
                      </div>
                    ) : candidates.length === 0 ? (
                      <div className={styles.standbyStage}>
                        <div className={styles.standbyHero}>
                          <span
                            className={`${styles.standbyEmblem} ${rapidPassMode ? styles.standbyEmblemRapid : ''}`}
                            aria-hidden="true"
                          >
                            {rapidPassMode ? <Zap size={22} /> : <ScanBarcode size={22} />}
                          </span>
                          <div className={styles.standbyCopy}>
                            <h3 className={styles.standbyTitle}>
                              {rapidPassMode
                                ? 'Rapid-Pass standby — pull trigger to auto-record PASS'
                                : 'Ready for barcode or QR scan'}
                            </h3>
                            <span className={styles.standbyDesc}>
                              {rapidPassMode
                                ? 'Every new exact label automatically records PASS. Previously scanned items pause here for review.'
                                : 'Pull your USB scanner trigger anywhere on this tab, open the camera scanner, or type a SKU / serial number above.'}
                            </span>
                          </div>
                        </div>

                        <div className={styles.standbySpecs}>
                          <div className={styles.specTile}>
                            <span className={styles.specTitle}>
                              <Usb size={12} aria-hidden="true" />
                              <span>USB / Bluetooth HID</span>
                            </span>
                            <span className={styles.specDetail}>
                              Global wedge capture even when the input is unfocused
                            </span>
                          </div>
                          <div className={styles.specTile}>
                            <span className={styles.specTitle}>
                              <ClipboardCheck size={12} aria-hidden="true" />
                              <span>Accepted labels</span>
                            </span>
                            <span className={styles.specDetail}>
                              SKU stickers, manufacturer serials, UUIDs, deep links &amp; JSON
                            </span>
                          </div>
                          <div className={styles.specTile}>
                            <span className={styles.specTitle}>
                              <Database size={12} aria-hidden="true" />
                              <span>Offline index</span>
                            </span>
                            <span className={styles.specDetail}>
                              {catalogStats.total > 0
                                ? `${catalogStats.total.toLocaleString()} resources indexed for instant lookup`
                                : 'Sync catalog once for instant offline scans'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* RIGHT COLUMN: Sticky Live Session Cockpit */}
                <aside className={styles.sessionRail} aria-label="Current audit session">
                  <div className={styles.sessionTopBlock}>
                    <div className={styles.sessionHeader}>
                      <div className={styles.sessionTitleWrap}>
                        <h3 className={styles.sessionTitle}>Session Feed</h3>
                        <span className={styles.sessionCountChip}>{sessionStats.total}</span>
                      </div>
                      <Space size={4}>
                        <Tooltip title="Export session records to CSV">
                          <Button
                            size="small"
                            icon={<Download size={13} />}
                            disabled={resolvedSessionEntries.length === 0}
                            onClick={handleExportSessionCsv}
                          >
                            CSV
                          </Button>
                        </Tooltip>
                        <Popconfirm
                          title="Clear this session's feed?"
                          description="Already recorded server audits and pending offline queue items are NOT deleted."
                          okText="Clear feed"
                          onConfirm={handleClearSession}
                          disabled={resolvedSessionEntries.length === 0}
                        >
                          <Tooltip title="Reset session counters and feed">
                            <Button
                              size="small"
                              type="text"
                              icon={<Trash2 size={13} />}
                              aria-label="Clear session feed"
                              disabled={resolvedSessionEntries.length === 0}
                            />
                          </Tooltip>
                        </Popconfirm>
                      </Space>
                    </div>

                    {/* Interactive 4-Metric Filter Pills */}
                    <div className={styles.sessionStatGrid} role="group" aria-label="Filter session feed by verdict">
                      <button
                        type="button"
                        className={`${styles.statPill} ${sessionFilter === 'ALL' ? styles.statPillActive : ''}`}
                        aria-pressed={sessionFilter === 'ALL'}
                        onClick={() => setSessionFilter('ALL')}
                      >
                        <span className={styles.statPillLabel}>All</span>
                        <span className={styles.statPillValue}>{sessionStats.total}</span>
                      </button>
                      <button
                        type="button"
                        className={`${styles.statPill} ${sessionFilter === 'PASS' ? styles.statPillActive : ''}`}
                        aria-pressed={sessionFilter === 'PASS'}
                        onClick={() => setSessionFilter((cur) => (cur === 'PASS' ? 'ALL' : 'PASS'))}
                      >
                        <span className={styles.statPillLabel}>Pass</span>
                        <span className={`${styles.statPillValue} ${styles.statValPass}`}>
                          {sessionStats.pass}
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`${styles.statPill} ${sessionFilter === 'FAIL' ? styles.statPillActive : ''}`}
                        aria-pressed={sessionFilter === 'FAIL'}
                        onClick={() => setSessionFilter((cur) => (cur === 'FAIL' ? 'ALL' : 'FAIL'))}
                      >
                        <span className={styles.statPillLabel}>Fail</span>
                        <span className={`${styles.statPillValue} ${styles.statValFail}`}>
                          {sessionStats.fail}
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`${styles.statPill} ${sessionFilter === 'NOT_ASSESSED' ? styles.statPillActive : ''}`}
                        aria-pressed={sessionFilter === 'NOT_ASSESSED'}
                        onClick={() =>
                          setSessionFilter((cur) => (cur === 'NOT_ASSESSED' ? 'ALL' : 'NOT_ASSESSED'))
                        }
                      >
                        <span className={styles.statPillLabel}>N/A</span>
                        <span className={`${styles.statPillValue} ${styles.statValWarn}`}>
                          {sessionStats.notAssessed}
                        </span>
                      </button>
                    </div>

                    {/* Proportional Verdict Bar + Catalog Coverage */}
                    <div className={styles.ratioTrackWrap}>
                      <div className={styles.ratioTrack} aria-hidden="true">
                        {passPct > 0 && (
                          <div className={styles.ratioSegPass} style={{ width: `${passPct}%` }} />
                        )}
                        {failPct > 0 && (
                          <div className={styles.ratioSegFail} style={{ width: `${failPct}%` }} />
                        )}
                        {warnPct > 0 && (
                          <div className={styles.ratioSegWarn} style={{ width: `${warnPct}%` }} />
                        )}
                      </div>
                      <div className={styles.ratioCaption}>
                        <span>
                          {sessionStats.total > 0
                            ? `${Math.round(passPct)}% pass rate`
                            : 'No scans in this run'}
                        </span>
                        {catalogCoveragePct !== null && (
                          <span>
                            {sessionStats.uniqueCount} / {catalogStats.total.toLocaleString()} catalog ({catalogCoveragePct}%)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {resolvedSessionEntries.length === 0 ? (
                    <div className={styles.sessionEmpty}>
                      <span className={styles.sessionEmptyTitle}>Quick Audit Workflow</span>
                      <ul className={styles.sessionGuideList}>
                        <li className={styles.sessionGuideItem}>
                          <ScanBarcode size={14} className={styles.sessionGuideIcon} aria-hidden="true" />
                          <span>Scan any asset sticker or press <span className={styles.kbd}>/</span> to search locally by SKU or name.</span>
                        </li>
                        <li className={styles.sessionGuideItem}>
                          <Keyboard size={14} className={styles.sessionGuideIcon} aria-hidden="true" />
                          <span>Press <span className={styles.kbd}>1</span> Pass, <span className={styles.kbd}>2</span> Fail, or <span className={styles.kbd}>3</span> N/A, then <span className={styles.kbd}>Ctrl</span>+<span className={styles.kbd}>↵</span> to record.</span>
                        </li>
                        <li className={styles.sessionGuideItem}>
                          <Zap size={14} className={styles.sessionGuideIcon} aria-hidden="true" />
                          <span>Switch to <strong>Rapid-Pass</strong> when sweeping verified racks to record PASS on every trigger pull.</span>
                        </li>
                      </ul>
                    </div>
                  ) : filteredSessionEntries.length === 0 ? (
                    <div className={styles.sessionEmpty}>
                      <span className={styles.sessionEmptyTitle}>
                        No {formatAuditResultLabel(sessionFilter).toLowerCase()} records in this session
                      </span>
                      <div>
                        <Button size="small" onClick={() => setSessionFilter('ALL')}>
                          Show all {sessionStats.total} scans
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.sessionList}>
                      {filteredSessionEntries.map((entry) => {
                        const accentClass =
                          entry.result === 'PASS'
                            ? styles.sessionItemPass
                            : entry.result === 'FAIL'
                              ? styles.sessionItemFail
                              : styles.sessionItemWarn;
                        const isSelected = activeTargetId === targetKey(entry.target);
                        return (
                          <button
                            key={entry.localId}
                            type="button"
                            className={`${styles.sessionItem} ${accentClass} ${isSelected ? styles.sessionItemSelected : ''}`}
                            onClick={() =>
                              openTargetForInspection(entry.target, {
                                initialResult: entry.result,
                                initialRemarks: entry.remarks,
                              })
                            }
                            title="Click to inspect or re-audit this resource"
                          >
                            <div className={styles.sessionItemTop}>
                              <span className={styles.sessionItemTitle}>
                                {entry.target.name || entry.target.sku}
                              </span>
                              <AuditResultBadge result={entry.result} compact />
                            </div>
                            <div className={styles.sessionItemSub}>
                              <span className={styles.sessionItemSubLeft}>
                                <span className={styles.mono}>
                                  {entry.target.sku || entry.target.uid?.slice(0, 8)}
                                </span>
                                {entry.target.location ? (
                                  <span>· {entry.target.location}</span>
                                ) : null}
                              </span>
                              <span className={styles.sessionItemSyncMeta}>
                                {entry.syncStatus === 'queued' ? (
                                  <Tooltip title="Queued offline — awaiting sync">
                                    <Clock size={12} className={styles.syncIconQueued} aria-label="Queued offline" />
                                  </Tooltip>
                                ) : entry.syncStatus === 'error' ? (
                                  <Tooltip title={entry.errorMessage || 'Sync error'}>
                                    <AlertCircle size={12} className={styles.syncIconError} aria-label="Sync error" />
                                  </Tooltip>
                                ) : (
                                  <Tooltip title="Synced to server">
                                    <CloudCheck size={12} className={styles.syncIconSynced} aria-label="Synced" />
                                  </Tooltip>
                                )}
                                <span>{dayjs(entry.auditedAt).format('HH:mm:ss')}</span>
                              </span>
                            </div>
                            {entry.remarks && (
                              <span className={styles.sessionItemRemark} title={entry.remarks}>
                                {entry.remarks}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </aside>
              </div>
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
                onFlushQueue={() => handleFlushQueue()}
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
