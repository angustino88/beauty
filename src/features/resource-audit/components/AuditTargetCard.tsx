import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Image, Input, Spin, Tooltip } from '@/components/ui/controls';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Flag,
  FolderTree,
  HelpCircle,
  Lock,
  MapPin,
  Plus,
  Send,
  UserCheck,
  Users,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { toneForStatus } from '@/shared/status/statusTone';
import { useGetResourceAuditsByUidQuery } from '../api';
import { useAuditResourceDetails } from '../hooks/useAuditResourceDetails';
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  AUDIT_RESULT_OPTIONS,
  PHYSICAL_SCAN_RESULT_OPTIONS,
  QUICK_REMARKS_BY_RESULT,
  type AuditContainerKind,
  type AuditResult,
  type ResolvedAuditTarget,
  type SessionAuditEntry,
} from '../types';
import { formatAuditResultLabel } from '../utils/auditPresentation';
import {
  hasRemarkChip,
  isShortcutBlockedByUsbBurst,
  toggleRemarkChip,
} from '../utils/parseScanPayload';
import type { ResourceAlertIcon, ResourceAlertTone } from '../utils/resourceInfo';
import {
  AuditResourceIconTile,
  AuditResultBadge,
  AuditUserCell,
} from './AuditBadges';
import styles from '../pages/ResourceAuditPage.module.css';

export interface ScanToStartSetupInfo {
  containerKind: AuditContainerKind;
  containerId: number;
  containerName: string;
  itemCount: number;
}

export interface SessionUnexpectedInfo {
  sessionTitle: string;
  expectedLocationPath: string;
}

interface AuditTargetCardProps {
  target: ResolvedAuditTarget;
  isOnline: boolean;
  isSubmitting: boolean;
  duplicateEntry?: SessionAuditEntry;
  /** Non-null when the scanned item belongs to a different location than the active ad-hoc scope. */
  scopeMismatchLocation?: string | null;
  /** Non-null when an active AuditSession is open and this item is outside its expected scope. */
  sessionUnexpectedInfo?: SessionUnexpectedInfo | null;
  /** Non-null when scanning a Room/Station/Bench outside an active session (Scan-to-Start CTA). */
  scanToStartSetup?: ScanToStartSetupInfo | null;
  onStartSetupAudit?: (info: ScanToStartSetupInfo) => void;
  /** Enables the 4th "Missing" verdict button (for expected checklist items or explicit flagging). */
  allowMissingVerdict?: boolean;
  /** Disables recording when inspecting an item from a completed/cancelled session. */
  isReadOnly?: boolean;
  initialResult?: AuditResult;
  initialRemarks?: string;
  onRecord: (result: AuditResult, remarks: string) => Promise<void>;
  onClearTarget: () => void;
}

interface UnifiedAlert {
  id: string;
  tone: ResourceAlertTone;
  icon: ResourceAlertIcon | 'fail';
  label: string;
  detail?: string;
}

function renderAlertIcon(icon: UnifiedAlert['icon']) {
  switch (icon) {
    case 'calendar':
      return <CalendarClock size={14} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'loan':
      return <UserCheck size={14} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'users':
      return <Users size={14} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'wrench':
      return <Wrench size={14} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'fail':
      return <XCircle size={14} aria-hidden="true" style={{ flexShrink: 0 }} />;
    default:
      return <AlertTriangle size={14} aria-hidden="true" style={{ flexShrink: 0 }} />;
  }
}

const DETAILS_OPEN_PREF_KEY = 'lm:audit:details-open';

/** The card is rebuilt for every item; remember whether "Details & history" was left open. */
function readDetailsOpenPref(): boolean {
  try {
    return window.localStorage.getItem(DETAILS_OPEN_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDetailsOpenPref(open: boolean): void {
  try {
    window.localStorage.setItem(DETAILS_OPEN_PREF_KEY, open ? '1' : '0');
  } catch {
    // Storage unavailable (private mode); the choice then lasts for this item only.
  }
}

function AuditTargetCardImpl({
  target,
  isOnline,
  isSubmitting,
  duplicateEntry,
  scopeMismatchLocation,
  sessionUnexpectedInfo,
  scanToStartSetup,
  onStartSetupAudit,
  allowMissingVerdict = false,
  isReadOnly = false,
  initialResult = 'PASS',
  initialRemarks = '',
  onRecord,
  onClearTarget,
}: AuditTargetCardProps) {
  const showMissingOption = allowMissingVerdict || initialResult === 'MISSING';
  const verdictOptions = showMissingOption ? AUDIT_RESULT_OPTIONS : PHYSICAL_SCAN_RESULT_OPTIONS;

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(readDetailsOpenPref);

  const copyTimerRef = useRef<number | null>(null);

  const { details, isLoadingDetails } = useAuditResourceDetails(target, isOnline);

  const uidHistory = useGetResourceAuditsByUidQuery(
    { uid: target.uid ?? '', page: 1, pageSize: 5 },
    { skip: !isOnline || !target.uid },
  );

  const recentAudits = uidHistory.data?.data ?? [];

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const copyValue = useCallback(async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1400);
    } catch {
      // Clipboard unavailable
    }
  }, []);

  // Esc dismisses the card (also on read-only sessions). Verdict shortcuts live in VerdictForm.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
      if (targetEl?.closest('.lm-ui-modal, .lm-ui-drawer, .lm-ui-image-preview-root')) return;
      if (isTextInput(targetEl)) return;
      event.preventDefault();
      onClearTarget();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClearTarget]);

  const latestAudit = recentAudits[0];

  // Merge audit-run context + resource alerts + prior FAIL/MISSING reason into one concise attention strip
  const unifiedAlerts = useMemo<UnifiedAlert[]>(() => {
    const list: UnifiedAlert[] = [];

    if (sessionUnexpectedInfo) {
      list.push({
        id: 'session-unexpected',
        tone: 'warning',
        icon: 'alert',
        label: `Not part of "${sessionUnexpectedInfo.sessionTitle}" — will be logged as Extra`,
        detail: `System location: ${sessionUnexpectedInfo.expectedLocationPath || 'Unassigned'}. Recording logs it as an unexpected scan.`,
      });
    } else if (scopeMismatchLocation) {
      list.push({
        id: 'scope-mismatch',
        tone: 'warning',
        icon: 'alert',
        label: `Outside "${scopeMismatchLocation}" scope`,
        detail: `Expected location: ${details.location || 'Unassigned'}`,
      });
    }

    if (duplicateEntry) {
      list.push({
        id: 'duplicate-scan',
        tone: 'warning',
        icon: 'alert',
        label: `Already audited as ${formatAuditResultLabel(duplicateEntry.result)} at ${dayjs(duplicateEntry.auditedAt).format('HH:mm:ss')}`,
      });
    }

    for (const alert of details.alerts) {
      list.push(alert);
    }

    if (latestAudit?.result?.value === 'FAIL' || latestAudit?.result?.value === 'MISSING') {
      const dateStr = dayjs(latestAudit.audited_at).format('DD MMM');
      const remarkSnippet = (latestAudit.remarks || '').trim();
      const verb = latestAudit.result.value === 'MISSING' ? 'marked missing' : 'failed';
      list.push({
        id: 'prior-issue',
        tone: 'danger',
        icon: 'fail',
        label: remarkSnippet
          ? `Last audit ${verb} (${dateStr}) — ${remarkSnippet}`
          : `Last audit ${verb} (${dateStr})`,
        detail: remarkSnippet
          ? `Prior audit on ${dayjs(latestAudit.audited_at).format('DD MMM YYYY')}: ${remarkSnippet}`
          : undefined,
      });
    }

    return list;
  }, [
    details.alerts,
    details.location,
    duplicateEntry,
    latestAudit,
    scopeMismatchLocation,
    sessionUnexpectedInfo,
  ]);

  const isOutOfScope = Boolean(sessionUnexpectedInfo || scopeMismatchLocation);
  const calibrationOverdue = details.alerts.some((a) => a.id === 'calibration-overdue');
  const isHealthyStatus = details.headerStatus
    ? toneForStatus(details.headerStatus.rawStatus) === 'success'
    : true;
  const typeLabel =
    AUDIT_RESOURCE_TYPE_OPTIONS.find((o) => o.value === target.resourceType)?.label ?? '';
  const metaParts = [
    details.subtitle || typeLabel,
    details.serialNumber && details.serialNumber !== target.sku ? `S/N ${details.serialNumber}` : '',
  ].filter(Boolean);

  // Attention: show the single most important signal; the rest stay one click away.
  const primaryAlert = unifiedAlerts[0];
  const extraAlerts = unifiedAlerts.slice(1);
  const attentionTone =
    primaryAlert?.tone === 'danger' ? 'danger' : primaryAlert?.tone === 'warning' ? 'warning' : 'info';

  const detailFacts = [
    ...details.highlights.filter((h) => h.key !== 'serial').map((h) => ({ label: h.label, value: h.value, mono: h.mono })),
    ...details.extraSpecs.map((x) => ({ label: x.label, value: x.value, mono: x.mono })),
  ];
  const hasHistory = isOnline && recentAudits.length > 0;
  const hasDetails =
    Boolean(details.owner || details.department || details.notes || target.uid) || detailFacts.length > 0 || hasHistory;

  const lastAuditResultVal = latestAudit?.result?.value;
  const lastAuditToneClass =
    lastAuditResultVal === 'PASS'
      ? styles.metricPass
      : lastAuditResultVal === 'FAIL'
        ? styles.metricFail
        : lastAuditResultVal === 'MISSING'
          ? styles.metricWarn
          : lastAuditResultVal === 'NOT_ASSESSED'
            ? styles.metricMuted
            : '';

  return (
    <div className={`${styles.targetSection} ${styles.calmCard}`} data-testid="audit-target-card">
      {scanToStartSetup && onStartSetupAudit && (
        <div className={styles.scanToStartBanner} data-testid="scan-to-start-banner">
          <div className={styles.scanToStartMain}>
            <FolderTree size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>
              Audit <strong>{scanToStartSetup.containerName}</strong> setup
              {scanToStartSetup.itemCount > 1 ? ` (${scanToStartSetup.itemCount} items)` : ''}
            </span>
          </div>
          <Button size="small" type="primary" onClick={() => onStartSetupAudit(scanToStartSetup)}>
            Start Setup Audit
          </Button>
        </div>
      )}

      {/* 1. Identity: what am I holding? */}
      <div className={styles.calmHeader}>
        <ResourceThumbnail
          key={details.imageUrl ?? 'none'}
          imageUrl={details.imageUrl}
          alt={target.name || target.sku}
          resourceType={target.resourceType}
        />

        <div className={styles.calmTitleBlock}>
          <div className={styles.calmTitleLine}>
            <h3 className={styles.calmName} title={target.name || target.sku}>
              {target.name || target.sku}
            </h3>
            {details.headerStatus && !isHealthyStatus && (
              <StatusBadge
                fit
                status={details.headerStatus.rawStatus}
                label={details.headerStatus.label}
                className={styles.compactStatusBadge}
              />
            )}
            {isLoadingDetails && <Spin size="small" />}
          </div>
          <div className={styles.calmMeta}>
            {target.sku && (
              <Tooltip title={copiedKey === 'sku' ? 'Copied' : 'Copy SKU'}>
                <button
                  type="button"
                  className={styles.calmSku}
                  onClick={() => void copyValue('sku', target.sku || target.uid || '')}
                >
                  {target.sku}
                  {copiedKey === 'sku' && <Check size={14} aria-hidden="true" />}
                </button>
              </Tooltip>
            )}
            {metaParts.map((part) => (
              <span key={part} className={styles.calmMetaPart} title={part}>
                {part}
              </span>
            ))}
          </div>
        </div>

        <Tooltip title="Dismiss (Esc)">
          <Button
            size="small"
            type="text"
            icon={<X size={16} />}
            aria-label="Clear selected resource"
            onClick={onClearTarget}
          />
        </Tooltip>
      </div>

      {/* 2. Where should it be? One line; flag only when it is somewhere else. */}
      {(details.locationSegments.length > 0 || target.resourceType !== 'license') && (
        <div className={styles.calmLocation} data-testid="audit-resource-info">
          <MapPin size={14} aria-hidden="true" className={styles.smartContextIcon} />
          {details.locationSegments.length > 0 ? (
            <span className={styles.calmLocationText} title={details.location}>
              {details.locationSegments.slice(0, -1).map((seg, idx) => (
                <Fragment key={`${seg}-${idx}`}>
                  <span className={styles.breadcrumbNode}>{seg}</span>
                  <ChevronRight size={14} aria-hidden="true" className={styles.breadcrumbSep} />
                </Fragment>
              ))}
              <span className={styles.breadcrumbLeaf}>
                {details.locationSegments[details.locationSegments.length - 1]}
              </span>
            </span>
          ) : (
            <span className={styles.smartMuted}>Unassigned location</span>
          )}
          {isOutOfScope && (
            <span className={styles.scopePillWarn}>
              {sessionUnexpectedInfo ? 'Unexpected' : 'Out of scope'}
            </span>
          )}
        </div>
      )}

      {/* 3. Needs attention: one line, the rest on demand. */}
      {primaryAlert && (
        <div
          className={`${styles.calmAttention} ${
            attentionTone === 'danger'
              ? styles.calmAttentionDanger
              : attentionTone === 'warning'
                ? styles.calmAttentionWarning
                : styles.calmAttentionInfo
          }`}
          role="status"
          data-testid="audit-smart-alerts"
        >
          <div className={styles.calmAttentionMain}>
            {renderAlertIcon(primaryAlert.icon)}
            <span className={styles.calmAttentionText} title={primaryAlert.detail || primaryAlert.label}>
              {primaryAlert.label}
            </span>
            {extraAlerts.length > 0 && (
              <button
                type="button"
                className={styles.calmAttentionMore}
                aria-expanded={alertsOpen}
                onClick={() => setAlertsOpen((v) => !v)}
              >
                {alertsOpen ? 'Less' : `+${extraAlerts.length} more`}
              </button>
            )}
          </div>
          {alertsOpen && extraAlerts.length > 0 && (
            <ul className={styles.calmAttentionList}>
              {extraAlerts.map((alert) => (
                <li key={alert.id} title={alert.detail || alert.label}>
                  {renderAlertIcon(alert.icon)}
                  <span>{alert.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* 4. The decision. */}
      {isReadOnly ? (
        <div className={`${styles.smartAlertRow} ${styles.smartAlertInfo}`}>
          <Lock size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>This session is closed and read-only. Start a follow-up session to re-audit.</span>
        </div>
      ) : (
        <VerdictForm
          verdictOptions={verdictOptions}
          showMissingOption={showMissingOption}
          initialResult={initialResult === 'MISSING' && !showMissingOption ? 'PASS' : initialResult}
          initialRemarks={initialRemarks}
          calibrationOverdue={calibrationOverdue}
          isOutOfScope={isOutOfScope}
          isOnline={isOnline}
          isSubmitting={isSubmitting}
          onRecord={onRecord}
        />
      )}

      {/* 5. Everything else, collapsed. */}
      {hasDetails && (
        <div className={styles.calmFooter}>
          <button
            type="button"
            className={styles.disclosureBtn}
            aria-expanded={detailsOpen}
            onClick={() => {
              const next = !detailsOpen;
              setDetailsOpen(next);
              writeDetailsOpenPref(next);
            }}
          >
            {detailsOpen ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            <span>Details & history</span>
          </button>
          {latestAudit && !detailsOpen && (
            <span className={styles.calmLastAudit}>
              Last audit{' '}
              <strong className={lastAuditToneClass}>
                {formatAuditResultLabel(latestAudit.result?.value, latestAudit.result?.label)}
              </strong>{' '}
              · {dayjs(latestAudit.audited_at).format('DD MMM')}
            </span>
          )}
          {uidHistory.isFetching && <Spin size="small" />}
        </div>
      )}

      {detailsOpen && hasDetails && (
        <div className={styles.calmDetails} data-testid="audit-smart-highlights">
          {(details.owner || details.department) && (
            <div className={styles.calmDetailsCustody}>
              {details.owner && <AuditUserCell user={details.owner} size={20} />}
              {details.department && (
                <span className={styles.smartDepartment} title={details.department}>
                  <Building2 size={14} aria-hidden="true" className={styles.smartContextIcon} />
                  <span>{details.department}</span>
                </span>
              )}
            </div>
          )}

          {(detailFacts.length > 0 || target.uid) && (
            <dl className={styles.calmFacts}>
              {detailFacts.map((fact) => (
                <div key={`${fact.label}-${fact.value}`}>
                  <dt>{fact.label}</dt>
                  <dd className={fact.mono ? styles.mono : undefined} title={fact.value}>{fact.value}</dd>
                </div>
              ))}
              {target.uid && (
                <div>
                  <dt>UID</dt>
                  <dd className={styles.mono} title={target.uid}>
                    <button
                      type="button"
                      className={styles.calmSku}
                      onClick={() => void copyValue('uid', target.uid ?? '')}
                    >
                      {target.uid.slice(0, 8)}…
                      {copiedKey === 'uid' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    </button>
                  </dd>
                </div>
              )}
            </dl>
          )}

          {details.notes && <div className={styles.extraNotes}>{details.notes}</div>}

          {hasHistory && (
            <div className={styles.historyList}>
              {recentAudits.map((entry) => (
                <div key={entry.id} className={styles.historyRow}>
                  <div className={styles.historyRowMain}>
                    <AuditResultBadge result={entry.result?.value} label={entry.result?.label} compact />
                    <AuditUserCell user={entry.auditor} size={20} emptyLabel="Auditor" />
                    {entry.remarks && (
                      <span className={styles.historyRemark} title={entry.remarks}>
                        {entry.remarks}
                      </span>
                    )}
                  </div>
                  <span className={styles.historyDate}>{dayjs(entry.audited_at).format('DD MMM YYYY, HH:mm')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Resource photo (click to enlarge); the type icon when there is none or it fails to load. */
function ResourceThumbnail({
  imageUrl,
  alt,
  resourceType,
}: {
  imageUrl: string | null;
  alt: string;
  resourceType: ResolvedAuditTarget['resourceType'];
}) {
  const [failed, setFailed] = useState(false);
  if (!imageUrl || failed) return <AuditResourceIconTile type={resourceType} size={18} />;
  return (
    <div className={`${styles.targetThumbnailWrap} ${styles.calmThumbnail}`}>
      <Image
        src={imageUrl}
        alt={alt}
        width={64}
        height={64}
        preview={{ mask: null }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function isTextInput(el: HTMLElement | null): boolean {
  return el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || Boolean(el?.isContentEditable);
}

interface VerdictFormProps {
  verdictOptions: typeof AUDIT_RESULT_OPTIONS;
  showMissingOption: boolean;
  initialResult: AuditResult;
  initialRemarks: string;
  calibrationOverdue: boolean;
  isOutOfScope: boolean;
  isOnline: boolean;
  isSubmitting: boolean;
  onRecord: (result: AuditResult, remarks: string) => Promise<void>;
}

/**
 * Verdict buttons, quick remarks, note and Record. Owns the chosen verdict and note so picking a
 * verdict or typing a note re-renders only this block, not the card's details and history.
 */
const VerdictForm = memo(function VerdictForm({
  verdictOptions,
  showMissingOption,
  initialResult,
  initialRemarks,
  calibrationOverdue,
  isOutOfScope,
  isOnline,
  isSubmitting,
  onRecord,
}: VerdictFormProps) {
  const [result, setResult] = useState<AuditResult>(initialResult);
  const [remarks, setRemarks] = useState(initialRemarks);
  const lastPrintableKeyMsRef = useRef<number>(0);
  const activeResultLabel = formatAuditResultLabel(result);

  // Keyboard shortcuts: [1] Pass, [2] Fail, [3] Not Assessed, [4] Missing (when allowed), Ctrl/Cmd+Enter Record
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
      if (targetEl?.closest('.lm-ui-modal, .lm-ui-drawer, .lm-ui-image-preview-root')) return;

      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        if (!isSubmitting) void onRecord(result, remarks);
        return;
      }

      if (isTextInput(targetEl) || event.ctrlKey || event.metaKey || event.altKey) return;

      const now = performance.now();
      const blockedByBurst = isShortcutBlockedByUsbBurst(now, lastPrintableKeyMsRef.current);
      if (event.key.length === 1) {
        lastPrintableKeyMsRef.current = now;
      }
      if (blockedByBurst) return;

      if (event.key === '1') {
        event.preventDefault();
        setResult('PASS');
      } else if (event.key === '2') {
        event.preventDefault();
        setResult('FAIL');
      } else if (event.key === '3') {
        event.preventDefault();
        setResult('NOT_ASSESSED');
      } else if (event.key === '4' && showMissingOption) {
        event.preventDefault();
        setResult('MISSING');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onRecord, remarks, result, showMissingOption]);

  // Context-aware quick remarks
  const recommendedRemarks = useMemo(() => {
    const base = [...QUICK_REMARKS_BY_RESULT[result]];
    if (result === 'FAIL') {
      if (calibrationOverdue && !base.includes('Calibration overdue')) {
        base.unshift('Calibration overdue');
      }
      if (isOutOfScope && !base.includes('Wrong location')) {
        base.unshift('Wrong location');
      }
    }
    return base;
  }, [calibrationOverdue, isOutOfScope, result]);

  return (
    <div className={styles.verdictBlock}>
      <div
        className={`${styles.resultPicker} ${verdictOptions.length === 4 ? styles.resultPicker4 : ''}`}
        role="radiogroup"
        aria-label="Audit verdict"
      >
        {verdictOptions.map((option) => {
          const selected = result === option.value;
          const activeClass =
            selected && option.value === 'PASS'
              ? styles.resultButtonPassActive
              : selected && option.value === 'FAIL'
                ? styles.resultButtonFailActive
                : selected && option.value === 'MISSING'
                ? styles.resultButtonMissingActive
                : selected && option.value === 'NOT_ASSESSED'
                  ? styles.resultButtonNotAssessedActive
                  : '';
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-keyshortcuts={option.shortcut}
              title={`Shortcut: ${option.shortcut}`}
              className={`${styles.resultButton} ${activeClass}`}
              onClick={() => setResult(option.value)}
            >
              {option.value === 'PASS' && <CheckCircle2 size={16} aria-hidden="true" />}
              {option.value === 'FAIL' && <XCircle size={16} aria-hidden="true" />}
              {option.value === 'NOT_ASSESSED' && <HelpCircle size={16} aria-hidden="true" />}
              {option.value === 'MISSING' && <Flag size={16} aria-hidden="true" />}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      {result !== 'PASS' && (
        <div className={styles.chipRow} aria-label="Quick remarks">
          {recommendedRemarks.map((chip) => {
            const active = hasRemarkChip(remarks, chip);
            return (
              <button
                key={chip}
                type="button"
                aria-pressed={active}
                className={`${styles.remarkChip} ${active ? styles.remarkChipActive : ''}`}
                onClick={() => setRemarks((cur) => toggleRemarkChip(cur, chip, 255))}
              >
                {active ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                <span>{chip}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className={styles.noteSubmitRow}>
        <Input
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          onPressEnter={() => {
            if (!isSubmitting) void onRecord(result, remarks);
          }}
          placeholder="Add a note (optional)"
          maxLength={255}
          allowClear
          size="large"
          style={{ fontSize: 'var(--lm-text-sm)' }}
          aria-label="Audit remarks"
        />
        <Tooltip title="Ctrl + Enter">
          <Button
            type="primary"
            className={styles.recordBtn}
            icon={<Send size={14} />}
            loading={isSubmitting}
            onClick={() => void onRecord(result, remarks)}
          >
            {isOnline ? `Record ${activeResultLabel}` : `Queue ${activeResultLabel}`}
          </Button>
        </Tooltip>
      </div>
    </div>
  );
});

/** Memoized so typing in the scan box does not re-render the open item card. */
export const AuditTargetCard = memo(AuditTargetCardImpl);
