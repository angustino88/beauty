import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Dropdown,
  Input,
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
  Camera,
  CheckCircle2,
  Clock,
  CloudCheck,
  CloudOff,
  Download,
  Flag,
  History,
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
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  type AuditResult,
  type AuditableResourceType,
  type CatalogResource,
  type ResolvedAuditTarget,
  type SessionAuditEntry,
} from '../types';
import { playAuditFeedbackTone } from '../utils/auditFeedback';
import { formatAuditResultLabel } from '../utils/auditPresentation';
import {
  buildMissingItemsCsv,
  buildReconciliationCsv,
  computeAuditReconciliation,
  extractScopeLocations,
} from '../utils/auditReconciliation';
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

type ScanMode = 'inspect' | 'rapid';
type ChecklistView = 'missing' | 'scanned' | 'issues';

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

export default function ResourceAuditPage() {
  const [activeTab, setActiveTab] = useState<'scanner' | 'log' | 'sync'>('scanner');
  const [scanInput, setScanInput] = useState('');
  const [scanInputFocused, setScanInputFocused] = useState(false);
  const [typeaheadIndex, setTypeaheadIndex] = useState(-1);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [scanMode, setScanMode] = useState<ScanMode>('inspect');
  const [scopeLocation, setScopeLocation] = useState<string | undefined>(undefined);
  const [scopeType, setScopeType] = useState<AuditableResourceType | undefined>(undefined);
  const [checklistView, setChecklistView] = useState<ChecklistView>('missing');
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
    if (activeTab === 'scanner' && !cameraOpen && !activeTarget) {
      focusScanInput();
    }
  }, [activeTab, cameraOpen, activeTarget, focusScanInput]);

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
    enabled: activeTab === 'scanner' && !cameraOpen,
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

  const scopeLabel = useMemo(() => {
    const parts: string[] = [];
    if (scopeLocation) parts.push(scopeLocation);
    if (scopeType) parts.push(scopeType);
    return parts.length > 0 ? parts.join(' · ') : 'All inventory';
  }, [scopeLocation, scopeType]);

  const exportMenuItems: MenuProps['items'] = [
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
      label: `Session Scans (${resolvedSessionEntries.length})`,
      disabled: resolvedSessionEntries.length === 0,
      onClick: () => {
        downloadCsvFile(
          buildSessionAuditCsv(resolvedSessionEntries),
          `labmango-audit-session-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`,
        );
        notify.success('Session CSV exported', { key: 'audit-export' });
      },
    },
  ];

  const handleClearSession = () => {
    setSessionEntries([]);
    setLastRapidEntry(null);
  };

  const activeDuplicateEntry = activeTarget
    ? sessionMapByTarget.get(targetKey(activeTarget))
    : undefined;

  const scopeMismatchLocation = useMemo(() => {
    if (!activeTarget || !scopeLocation) return null;
    if (activeTarget.location.trim().toLowerCase() === scopeLocation.trim().toLowerCase()) {
      return null;
    }
    return scopeLocation;
  }, [activeTarget, scopeLocation]);

  const activeTargetId = activeTarget ? targetKey(activeTarget) : null;
  const cameraSupported = isNativeCameraScannerSupported();

  const expectedDenom = Math.max(1, reconciliation.expectedTotal);
  const passPct = (reconciliation.passCount / expectedDenom) * 100;
  const failPct = (reconciliation.failCount / expectedDenom) * 100;
  const warnPct = (reconciliation.notAssessedCount / expectedDenom) * 100;

  const combinedIssues = useMemo(
    () => [...reconciliation.issueEntries, ...reconciliation.outOfScopeEntries],
    [reconciliation.issueEntries, reconciliation.outOfScopeEntries],
  );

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
                {/* Compact Scope & Inventory Summary Bar */}
                <div className={styles.summaryStrip} role="region" aria-label="Inventory audit summary">
                  <div className={styles.scopeControls}>
                    <Select
                      allowClear
                      showSearch
                      size="middle"
                      style={{ minWidth: 180, maxWidth: 240 }}
                      placeholder="All locations"
                      value={scopeLocation}
                      onChange={setScopeLocation}
                      options={locationOptions.map((loc) => ({
                        value: loc.value,
                        label: `${loc.value} (${loc.count})`,
                      }))}
                      aria-label="Filter audit scope by location"
                    />
                    <Select
                      allowClear
                      size="middle"
                      style={{ width: 132 }}
                      placeholder="All types"
                      value={scopeType}
                      onChange={(val) => setScopeType(val as AuditableResourceType | undefined)}
                      options={AUDIT_RESOURCE_TYPE_OPTIONS.map((o) => ({
                        value: o.value,
                        label: o.label,
                      }))}
                      aria-label="Filter audit scope by asset type"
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
                        <span>Missing</span>
                      </span>
                    </div>

                    <div className={styles.progressCompact}>
                      <div className={styles.progressTrack} aria-hidden="true">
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
                      <span className={styles.progressLabel}>
                        {reconciliation.auditedCount}/{reconciliation.expectedTotal} ({reconciliation.progressPct}%)
                      </span>
                    </div>

                    <Dropdown menu={{ items: exportMenuItems }} trigger={['click']}>
                      <Button size="middle" icon={<Download size={14} />}>
                        Export
                      </Button>
                    </Dropdown>
                  </div>
                </div>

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
                              placeholder="Scan QR / barcode or search SKU…"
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
                            <span>Auto-PASS on scan</span>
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
                          key={`${targetKey(activeTarget)}-${activeInitialResult}-${activeInitialRemarks}`}
                          target={activeTarget}
                          isOnline={isOnline}
                          isSubmitting={isRecording}
                          duplicateEntry={activeDuplicateEntry}
                          activeScopeLocation={scopeLocation}
                          scopeMismatchLocation={scopeMismatchLocation}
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
                            {rapidPassMode ? 'Ready for Rapid-Pass scan' : 'Ready to scan'}
                          </h3>
                          <span className={styles.standbySub}>
                            Scan a label or pick an item from the checklist
                          </span>

                          {reconciliation.byType.length > 0 && (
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
                                      : `${bucket.missing} missing`}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Sticky Inventory Checklist (Missing / Scanned / Issues) */}
                  <aside className={styles.checklistRail} aria-label="Inventory checklist">
                    <div className={styles.checklistHeader}>
                      <div className={styles.checklistTopRow}>
                        <h3 className={styles.checklistTitle}>Inventory Checklist</h3>
                        <Popconfirm
                          title="Reset this audit run?"
                          description="Server audit records are kept."
                          okText="Reset"
                          onConfirm={handleClearSession}
                          disabled={resolvedSessionEntries.length === 0}
                        >
                          <Tooltip title="Reset current run">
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
                          { value: 'missing', label: `Missing (${reconciliation.missingCount})` },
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
                                  onClick={() => openTargetForInspection(catalogItemToTarget(item, 'checklist'))}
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
                                  <Tooltip title="Flag as missing / fail">
                                    <Button
                                      size="small"
                                      type="text"
                                      danger
                                      icon={<Flag size={13} />}
                                      aria-label={`Flag ${item.name || item.sku} as missing`}
                                      onClick={() =>
                                        openTargetForInspection(catalogItemToTarget(item, 'checklist'), {
                                          initialResult: 'FAIL',
                                          initialRemarks: 'Missing / not found',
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
