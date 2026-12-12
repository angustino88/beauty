import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Empty,
  Input,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  type InputRef,
} from 'antd';
import {
  Camera,
  CloudOff,
  Download,
  History,
  RefreshCw,
  ScanBarcode,
  Search,
  UploadCloud,
  Usb,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import dayjs from 'dayjs';
import { PageHeader } from '@/components/layout/PageHeader';
import type { ResourceLookupMatchRead } from '@/shared/api/generated/api';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { useLazyLookupAuditResourcesQuery } from '../api';
import { AuditLogTab } from '../components/AuditLogTab';
import { AuditQueueTab } from '../components/AuditQueueTab';
import { AuditTargetCard } from '../components/AuditTargetCard';
import { CameraQrModal } from '../components/CameraQrModal';
import { isNativeCameraScannerSupported } from '../utils/cameraSupport';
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
import {
  buildSessionAuditCsv,
  matchCatalogResources,
  parseScanPayload,
} from '../utils/parseScanPayload';
import styles from './ResourceAuditPage.module.css';

const SCAN_INPUT_ID = 'lm-audit-scan-input';
const SOUND_PREF_KEY = 'lm:audit:sound';

const RESULT_COLOR: Record<AuditResult, string> = {
  PASS: 'success',
  FAIL: 'error',
  NOT_ASSESSED: 'warning',
};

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

export default function ResourceAuditPage() {
  const [activeTab, setActiveTab] = useState<'scanner' | 'log' | 'sync'>('scanner');
  const [scanInput, setScanInput] = useState('');
  const [rapidPassMode, setRapidPassMode] = useState(false);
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
  const [candidates, setCandidates] = useState<ResolvedAuditTarget[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [sessionEntries, setSessionEntries] = useState<SessionAuditEntry[]>([]);

  const scanInputRef = useRef<InputRef | null>(null);
  const autoSyncedOnceRef = useRef(false);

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

  // Auto-hydrate the offline catalog silently on first visit so USB scans resolve locally in <1ms.
  useEffect(() => {
    if (!isStorageReady || autoSyncedOnceRef.current) return;
    autoSyncedOnceRef.current = true;
    if (isOnline && catalog.length === 0) {
      void syncCatalog({ silent: true });
    }
  }, [isStorageReady, isOnline, catalog.length, syncCatalog]);

  useEffect(() => {
    if (activeTab === 'scanner' && !cameraOpen) {
      focusScanInput();
    }
  }, [activeTab, cameraOpen, focusScanInput]);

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

  const sessionMapByTarget = useMemo(() => {
    const map = new Map<string, SessionAuditEntry>();
    for (const entry of sessionEntries) {
      const key = targetKey(entry.target);
      if (!map.has(key)) {
        map.set(key, entry);
      }
    }
    return map;
  }, [sessionEntries]);

  const executeRecord = useCallback(
    async (target: ResolvedAuditTarget, result: AuditResult, remarks: string) => {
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
        if (outcome.syncStatus === 'queued') {
          notify.warning(`Queued offline: ${result}`, {
            description: `${target.name || target.sku} will sync automatically when back online.`,
            code: target.sku || undefined,
          });
        } else {
          notify.success(`Audit recorded: ${result}`, {
            description: target.name || target.sku,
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
      const existing = sessionMapByTarget.get(targetKey(target));

      if (allowRapidPass && rapidPassMode && !existing) {
        await executeRecord(target, 'PASS', '');
        return;
      }

      setActiveTarget(target);
      if (existing) {
        playAuditFeedbackTone('duplicate', soundEnabled);
      } else {
        playAuditFeedbackTone('scan', soundEnabled);
      }
    },
    [executeRecord, rapidPassMode, sessionMapByTarget, soundEnabled],
  );

  const handleScanValue = useCallback(
    async (rawValue: string) => {
      const parsed = parseScanPayload(rawValue);
      if (parsed.kind === 'empty') return;

      setLastScannedCode(parsed.value);
      setScanInput('');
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
        setCandidates(localMatch.candidates.map((item) => catalogItemToTarget(item, 'partial')));
        return;
      }

      // 4. Not found in catalog or server
      playAuditFeedbackTone('error', soundEnabled);
      setActiveTarget(null);
      setLookupError(
        isOnline
          ? `No resource matched "${parsed.value}". Verify the QR/barcode sticker or sync the catalog.`
          : `No offline catalog entry matched "${parsed.value}". Sync the catalog when online or check the SKU.`,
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

  const sessionStats = useMemo(() => {
    let pass = 0;
    let fail = 0;
    let notAssessed = 0;
    for (const entry of sessionEntries) {
      if (entry.result === 'PASS') pass += 1;
      else if (entry.result === 'FAIL') fail += 1;
      else notAssessed += 1;
    }
    return {
      total: sessionEntries.length,
      pass,
      fail,
      notAssessed,
    };
  }, [sessionEntries]);

  const handleExportSessionCsv = () => {
    if (sessionEntries.length === 0) return;
    const csv = buildSessionAuditCsv(sessionEntries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `labmango-audit-session-${dayjs().format('YYYY-MM-DD-HHmm')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeDuplicateEntry = activeTarget
    ? sessionMapByTarget.get(targetKey(activeTarget))
    : undefined;

  const cameraSupported = isNativeCameraScannerSupported();

  return (
    <div className={styles.page}>
      <PageHeader
        title="Inventory Audit"
        description="Scan equipment, bench, station, room, or license QR & barcode labels with a USB scanner or camera."
        wrapControls
        controls={(
          <div className={styles.headerControls}>
            <span className={styles.statusPill} title={isOnline ? 'Connected to server' : 'Offline mode active'}>
              <span className={`${styles.statusDot} ${!isOnline ? styles.statusDotOffline : ''}`} />
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </span>

            <Tooltip
              title={
                catalogStats.lastSyncAt
                  ? `Offline catalog last synced ${dayjs(catalogStats.lastSyncAt).format('MMM D, HH:mm:ss')}`
                  : 'Sync auditable resources for instant offline USB scanning'
              }
            >
              <Button
                size="small"
                icon={<RefreshCw size={13} />}
                loading={isSyncingCatalog}
                disabled={!isOnline}
                onClick={() => void syncCatalog()}
              >
                {catalogStats.total > 0
                  ? `${catalogStats.total.toLocaleString()} cached`
                  : 'Sync catalog'}
              </Button>
            </Tooltip>

            {pendingQueue.length > 0 && (
              <Button
                size="small"
                type="primary"
                icon={<UploadCloud size={13} />}
                loading={isFlushingQueue}
                disabled={!isOnline}
                onClick={() => void flushQueue()}
              >
                Sync {pendingQueue.length} queued
              </Button>
            )}

            <Tooltip title={soundEnabled ? 'Mute scanner beeps' : 'Enable scanner beeps'}>
              <Button
                size="small"
                icon={soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                aria-label={soundEnabled ? 'Mute scanner beeps' : 'Enable scanner beeps'}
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
          title="Working offline — USB scanning remains active"
          description={
            catalogStats.total > 0
              ? `Scanning against ${catalogStats.total.toLocaleString()} cached resources. Recorded audits are queued locally with idempotency keys and will sync automatically when connection returns.`
              : 'No offline catalog cached yet. Connect once and click Sync catalog to enable offline scanning.'
          }
        />
      )}

      <div className={styles.summaryGrid} aria-label="Audit session summary">
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Scanned This Session</span>
          <span className={styles.kpiValue}>{sessionStats.total}</span>
          <span className={styles.kpiHint}>
            {lastScannedCode ? `Last: ${lastScannedCode}` : 'Ready for USB trigger'}
          </span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Passed</span>
          <span className={`${styles.kpiValue} ${styles.kpiValuePass}`}>{sessionStats.pass}</span>
          <span className={styles.kpiHint}>Verified OK</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Failed</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueFail}`}>{sessionStats.fail}</span>
          <span className={styles.kpiHint}>Requires follow-up</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Not Assessed</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueWarn}`}>{sessionStats.notAssessed}</span>
          <span className={styles.kpiHint}>Deferred / unreachable</span>
        </div>
        <button
          type="button"
          className={`${styles.kpiCard} ${styles.kpiCardInteractive}`}
          onClick={() => setActiveTab('sync')}
        >
          <span className={styles.kpiLabel}>Pending Sync Queue</span>
          <span className={`${styles.kpiValue} ${pendingQueue.length > 0 ? styles.kpiValueWarn : ''}`}>
            {pendingQueue.length}
          </span>
          <span className={styles.kpiHint}>
            {pendingQueue.length > 0 ? 'Click to review & sync' : 'All audits synced'}
          </span>
        </button>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'scanner' | 'log' | 'sync')}
        items={[
          {
            key: 'scanner',
            label: (
              <Space size={6}>
                <ScanBarcode size={14} aria-hidden="true" />
                <span>USB &amp; QR Scanner</span>
              </Space>
            ),
            children: (
              <div className={styles.scannerWorkspace}>
                <div className={styles.panel}>
                  <div className={styles.scanBarHeader}>
                    <span className={styles.usbReadyBadge}>
                      <span className={styles.usbPulse} aria-hidden="true" />
                      <Usb size={13} aria-hidden="true" />
                      <span>USB Barcode / QR Scanner Ready</span>
                    </span>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      Pull scanner trigger anywhere on this tab, or type SKU / serial / UID
                    </Typography.Text>
                  </div>

                  <form
                    className={styles.scanInputRow}
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleScanValue(scanInput);
                    }}
                  >
                    <div className={styles.scanInputWrap}>
                      <Input
                        id={SCAN_INPUT_ID}
                        ref={scanInputRef}
                        size="large"
                        allowClear
                        value={scanInput}
                        onChange={(event) => setScanInput(event.target.value)}
                        prefix={<ScanBarcode size={16} aria-hidden="true" />}
                        placeholder="Scan barcode / QR sticker or type SKU, serial number, or UID..."
                        aria-label="Scan barcode or enter SKU, serial number, or UID"
                      />
                    </div>
                    <Button
                      type="primary"
                      size="large"
                      htmlType="submit"
                      icon={<Search size={15} />}
                      loading={isLookingUp}
                    >
                      Lookup
                    </Button>
                    <Tooltip
                      title={
                        cameraSupported
                          ? 'Scan using device camera'
                          : 'Camera BarcodeDetector requires Chrome or Edge'
                      }
                    >
                      <Button
                        size="large"
                        icon={<Camera size={15} />}
                        onClick={() => setCameraOpen(true)}
                      >
                        Camera
                      </Button>
                    </Tooltip>
                  </form>

                  <div className={styles.scanModeRow}>
                    <div className={styles.scanModeOption}>
                      <Switch
                        size="small"
                        checked={rapidPassMode}
                        onChange={(checked) => {
                          setRapidPassMode(checked);
                          focusScanInput();
                        }}
                        aria-label="Enable Rapid-Pass USB scan mode"
                      />
                      <Zap size={14} aria-hidden="true" />
                      <strong>Rapid-Pass Mode</strong>
                    </div>
                    <span className={styles.scanModeHint}>
                      {rapidPassMode
                        ? 'Every new exact USB scan immediately records PASS (duplicates pause for review).'
                        : 'Standard mode: inspect resource card & prior audits before recording.'}
                    </span>
                  </div>

                  {lookupError && (
                    <InlineAlert
                      variant="error"
                      title="Resource not found"
                      description={lookupError}
                    />
                  )}

                  {candidates.length > 0 && (
                    <div className={styles.candidateList} aria-label="Matching resources">
                      <span className={styles.metaLabel}>
                        Select matching resource ({candidates.length})
                      </span>
                      {candidates.map((item) => (
                        <button
                          key={targetKey(item)}
                          type="button"
                          className={styles.candidateButton}
                          onClick={() => void selectTarget(item, false)}
                        >
                          <div className={styles.candidateMeta}>
                            <span className={styles.candidateTitle}>
                              {item.name || item.sku}
                            </span>
                            <span className={styles.candidateSub}>
                              <span className={styles.mono}>{item.sku || item.uid}</span>
                              {item.location ? ` · ${item.location}` : ''}
                            </span>
                          </div>
                          <Tag color="purple" style={{ marginInlineEnd: 0, textTransform: 'capitalize' }}>
                            {item.resourceType}
                          </Tag>
                        </button>
                      ))}
                    </div>
                  )}

                  {activeTarget ? (
                    <AuditTargetCard
                      key={targetKey(activeTarget)}
                      target={activeTarget}
                      isOnline={isOnline}
                      isSubmitting={isRecording}
                      duplicateEntry={activeDuplicateEntry}
                      onRecord={(res, rem) => executeRecord(activeTarget, res, rem)}
                      onClearTarget={() => {
                        setActiveTarget(null);
                        focusScanInput();
                      }}
                    />
                  ) : candidates.length === 0 ? (
                    <div className={styles.emptyScannerBox}>
                      <span className={styles.emptyScannerIcon} aria-hidden="true">
                        <ScanBarcode size={22} />
                      </span>
                      <div className={styles.emptyScannerTitle}>
                        Ready to scan with your USB barcode / QR gun
                      </div>
                      <div style={{ maxWidth: 440, fontSize: 13 }}>
                        Aim at any Lab Mango QR label (SKU), equipment serial barcode, or UUID label and pull the trigger.
                        {catalogStats.total > 0
                          ? ` ${catalogStats.total.toLocaleString()} resources are indexed locally for instant lookup.`
                          : ''}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className={styles.panel}>
                  <div className={styles.sessionHeader}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                        This Session ({sessionEntries.length})
                      </h3>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        Live stream of scans recorded in this run
                      </Typography.Text>
                    </div>
                    <Space size={6}>
                      <Button
                        size="small"
                        icon={<Download size={13} />}
                        disabled={sessionEntries.length === 0}
                        onClick={handleExportSessionCsv}
                      >
                        CSV
                      </Button>
                      <Button
                        size="small"
                        disabled={sessionEntries.length === 0}
                        onClick={() => setSessionEntries([])}
                      >
                        Clear
                      </Button>
                    </Space>
                  </div>

                  {sessionEntries.length === 0 ? (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="No scans recorded in this session yet."
                    />
                  ) : (
                    <div className={styles.sessionList}>
                      {sessionEntries.map((entry) => (
                        <div key={entry.localId} className={styles.sessionItem}>
                          <div className={styles.sessionItemTop}>
                            <span className={styles.sessionItemTitle} title={entry.target.name || entry.target.sku}>
                              {entry.target.name || entry.target.sku}
                            </span>
                            <Space size={4}>
                              <Tag
                                color={RESULT_COLOR[entry.result]}
                                style={{ marginInlineEnd: 0 }}
                              >
                                {entry.result}
                              </Tag>
                              {entry.syncStatus === 'queued' && (
                                <Tag color="warning" style={{ marginInlineEnd: 0 }}>
                                  Queued
                                </Tag>
                              )}
                              {entry.syncStatus === 'error' && (
                                <Tag color="error" style={{ marginInlineEnd: 0 }}>
                                  Error
                                </Tag>
                              )}
                            </Space>
                          </div>
                          <div className={styles.sessionItemSub}>
                            <span className={styles.mono}>
                              {entry.target.sku || entry.target.uid?.slice(0, 8)}
                            </span>
                            <span>{dayjs(entry.auditedAt).format('HH:mm:ss')}</span>
                          </div>
                          {entry.remarks && (
                            <div style={{ fontSize: 12, color: 'var(--lm-text-secondary)' }}>
                              {entry.remarks}
                            </div>
                          )}
                          <div>
                            <Button
                              size="small"
                              type="link"
                              style={{ padding: 0, height: 'auto', fontSize: 12 }}
                              onClick={() => {
                                setActiveTarget(entry.target);
                                setCandidates([]);
                                setLookupError(null);
                              }}
                            >
                              Inspect / Re-audit
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: 'log',
            label: (
              <Space size={6}>
                <History size={14} aria-hidden="true" />
                <span>Audit Log</span>
              </Space>
            ),
            children: <AuditLogTab />,
          },
          {
            key: 'sync',
            label: (
              <Space size={6}>
                <CloudOff size={14} aria-hidden="true" />
                <span>Offline &amp; Sync</span>
                {pendingQueue.length > 0 && (
                  <Badge count={pendingQueue.length} size="small" />
                )}
              </Space>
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
        onClose={() => setCameraOpen(false)}
        onDetected={(raw) => {
          setCameraOpen(false);
          void handleScanValue(raw);
        }}
      />
    </div>
  );
}
