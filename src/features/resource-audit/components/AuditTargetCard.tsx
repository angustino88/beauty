import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Image, Input, Spin, Tooltip } from 'antd';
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
  Info,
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
import { useGetResourceAuditsByUidQuery } from '../api';
import { useAuditResourceDetails } from '../hooks/useAuditResourceDetails';
import {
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
  AuditResourceBadge,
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
  /** Currently active ad-hoc scope location filter (if any). */
  activeScopeLocation?: string;
  /** Non-null when the scanned item belongs to a different location than the active ad-hoc scope. */
  scopeMismatchLocation?: string | null;
  /** Non-null when an active AuditSession is open and this item is outside its expected scope. */
  sessionUnexpectedInfo?: SessionUnexpectedInfo | null;
  /** True when the active session expects this resource (shows In Scope pill). */
  inActiveSessionScope?: boolean;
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
      return <CalendarClock size={13} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'loan':
      return <UserCheck size={13} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'users':
      return <Users size={13} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'wrench':
      return <Wrench size={13} aria-hidden="true" style={{ flexShrink: 0 }} />;
    case 'fail':
      return <XCircle size={13} aria-hidden="true" style={{ flexShrink: 0 }} />;
    default:
      return <AlertTriangle size={13} aria-hidden="true" style={{ flexShrink: 0 }} />;
  }
}

export function AuditTargetCard({
  target,
  isOnline,
  isSubmitting,
  duplicateEntry,
  activeScopeLocation,
  scopeMismatchLocation,
  sessionUnexpectedInfo,
  inActiveSessionScope,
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

  const [result, setResult] = useState<AuditResult>(
    initialResult === 'MISSING' && !showMissingOption ? 'PASS' : initialResult,
  );
  const [remarks, setRemarks] = useState(initialRemarks);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const lastPrintableKeyMsRef = useRef<number>(0);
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

  // Keyboard shortcuts: [1] Pass, [2] Fail, [3] Not Assessed, [4] Missing (when allowed), Ctrl/Cmd+Enter Record, Esc Clear
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
      if (targetEl?.closest('.ant-modal, .ant-drawer, .ant-image-preview-root')) return;

      const inTextInput =
        targetEl?.tagName === 'INPUT'
        || targetEl?.tagName === 'TEXTAREA'
        || targetEl?.isContentEditable;

      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        if (!isSubmitting && !isReadOnly) {
          void onRecord(result, remarks);
        }
        return;
      }

      if (event.key === 'Escape' && !inTextInput) {
        event.preventDefault();
        onClearTarget();
        return;
      }

      if (inTextInput || isReadOnly || event.ctrlKey || event.metaKey || event.altKey) return;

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
  }, [isReadOnly, isSubmitting, onClearTarget, onRecord, remarks, result, showMissingOption]);

  const latestAudit = recentAudits[0];
  const activeResultLabel = formatAuditResultLabel(result);

  // Merge audit-run context + resource alerts + prior FAIL/MISSING reason into one concise attention strip
  const unifiedAlerts = useMemo<UnifiedAlert[]>(() => {
    const list: UnifiedAlert[] = [];

    if (sessionUnexpectedInfo) {
      list.push({
        id: 'session-unexpected',
        tone: 'warning',
        icon: 'alert',
        label: `Unexpected in "${sessionUnexpectedInfo.sessionTitle}" — system expects: ${sessionUnexpectedInfo.expectedLocationPath || 'Unassigned'}`,
        detail: `This item is outside the session scope. Recording logs it as an unexpected scan.`,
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
      const dateStr = dayjs(latestAudit.audited_at).format('MMM D');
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
          ? `Prior audit on ${dayjs(latestAudit.audited_at).format('MMM D, YYYY')}: ${remarkSnippet}`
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

  // Context-aware quick remarks
  const recommendedRemarks = useMemo(() => {
    const base = [...QUICK_REMARKS_BY_RESULT[result]];
    if (result === 'FAIL') {
      if (details.alerts.some((a) => a.id === 'calibration-overdue') && !base.includes('Calibration overdue')) {
        base.unshift('Calibration overdue');
      }
      if ((scopeMismatchLocation || sessionUnexpectedInfo) && !base.includes('Wrong location')) {
        base.unshift('Wrong location');
      }
    }
    return base;
  }, [details.alerts, result, scopeMismatchLocation, sessionUnexpectedInfo]);

  const showLocationRow =
    details.locationSegments.length > 0 || target.resourceType !== 'license';
  const showCustodyRow = Boolean(details.owner || details.department);
  const showContextSection = showLocationRow || showCustodyRow;
  const showInfoPanel = showContextSection || details.highlights.length > 0;

  const extraCount =
    details.extraSpecs.length + (details.notes ? 1 : 0) + (target.uid ? 1 : 0);
  const hasExtraInfo = extraCount > 0;

  const lastAuditResultVal = latestAudit?.result?.value;
  const lastAuditToneClass =
    lastAuditResultVal === 'PASS'
      ? styles.metricPass
      : lastAuditResultVal === 'FAIL' || lastAuditResultVal === 'MISSING'
        ? styles.metricFail
        : lastAuditResultVal === 'NOT_ASSESSED'
          ? styles.metricWarn
          : '';

  const showScopePill = Boolean(
    sessionUnexpectedInfo || inActiveSessionScope || activeScopeLocation,
  );
  const isOutOfScope = Boolean(sessionUnexpectedInfo || scopeMismatchLocation);

  return (
    <div className={styles.targetSection} data-testid="audit-target-card">
      {/* Scan-to-Start Banner when scanning a Room / Station / Bench outside a session */}
      {scanToStartSetup && onStartSetupAudit && (
        <div className={styles.scanToStartBanner} data-testid="scan-to-start-banner">
          <div className={styles.scanToStartMain}>
            <FolderTree size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>
              Audit <strong>{scanToStartSetup.containerName}</strong> setup
              {scanToStartSetup.itemCount > 1
                ? ` (${scanToStartSetup.itemCount} items incl. nested & licenses)`
                : ''}
            </span>
          </div>
          <Button
            size="small"
            type="primary"
            onClick={() => onStartSetupAudit(scanToStartSetup)}
          >
            Start Setup Audit
          </Button>
        </div>
      )}

      {/* 1. Smart Identity Header */}
      <div className={styles.targetIdentityRow}>
        <div className={styles.targetIdentityMain}>
          {details.imageUrl ? (
            <div className={styles.targetThumbnailWrap}>
              <Image
                src={details.imageUrl}
                alt={target.name || target.sku}
                width={46}
                height={46}
              />
            </div>
          ) : (
            <AuditResourceIconTile type={target.resourceType} size={19} />
          )}

          <div className={styles.targetTitleBlock}>
            <div className={styles.targetBadges}>
              <AuditResourceBadge type={target.resourceType} compact />
              {target.sku && (
                <Tooltip title={copiedKey === 'sku' ? 'Copied' : 'Copy SKU'}>
                  <button
                    type="button"
                    className={styles.copyChip}
                    onClick={() => void copyValue('sku', target.sku || target.uid || '')}
                  >
                    <span>{target.sku}</span>
                    {copiedKey === 'sku' ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                  </button>
                </Tooltip>
              )}
              {details.headerStatus && (
                <StatusBadge
                  fit
                  status={details.headerStatus.rawStatus}
                  label={details.headerStatus.label}
                  className={styles.compactStatusBadge}
                />
              )}
              {isLoadingDetails && <Spin size="small" />}
            </div>

            <h3 className={styles.targetName}>{target.name || target.sku}</h3>
            {details.subtitle && (
              <span className={styles.targetSubtitle} title={details.subtitle}>
                {details.subtitle}
              </span>
            )}
          </div>
        </div>

        <Tooltip title="Dismiss (Esc)">
          <Button
            size="small"
            type="text"
            icon={<X size={15} />}
            aria-label="Clear selected resource"
            onClick={onClearTarget}
          />
        </Tooltip>
      </div>

      {/* 2. Exception-First Smart Attention Strip */}
      {unifiedAlerts.length > 0 && (
        <div className={styles.smartAlertList} role="status" data-testid="audit-smart-alerts">
          {unifiedAlerts.map((alert) => {
            const toneClass =
              alert.tone === 'danger'
                ? styles.smartAlertDanger
                : alert.tone === 'warning'
                  ? styles.smartAlertWarning
                  : alert.tone === 'reserved'
                    ? styles.smartAlertReserved
                    : styles.smartAlertInfo;
            return (
              <div
                key={alert.id}
                className={`${styles.smartAlertRow} ${toneClass}`}
                title={alert.detail || alert.label}
              >
                {renderAlertIcon(alert.icon)}
                <span className={styles.smartAlertText}>{alert.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Smart Adaptive Info Panel */}
      {showInfoPanel && (
        <div className={styles.smartInfoPanel} data-testid="audit-resource-info">
          {showContextSection && (
            <div className={styles.smartContextRows}>
              {showLocationRow && (
                <div className={styles.smartContextRow}>
                  <span className={styles.smartContextMain}>
                    <MapPin size={13} aria-hidden="true" className={styles.smartContextIcon} />
                    {details.locationSegments.length > 0 ? (
                      <span className={styles.locationBreadcrumb} title={details.location}>
                        {details.locationSegments.map((seg, idx) => (
                          <Fragment key={`${seg}-${idx}`}>
                            {idx > 0 && (
                              <ChevronRight
                                size={12}
                                aria-hidden="true"
                                className={styles.breadcrumbSep}
                              />
                            )}
                            <span
                              className={
                                idx === details.locationSegments.length - 1
                                  ? styles.breadcrumbLeaf
                                  : styles.breadcrumbNode
                              }
                            >
                              {seg}
                            </span>
                          </Fragment>
                        ))}
                      </span>
                    ) : (
                      <span className={styles.smartMuted}>Unassigned location</span>
                    )}
                  </span>

                  {showScopePill && (
                    <span
                      className={
                        isOutOfScope ? styles.scopePillWarn : styles.scopePillMatch
                      }
                    >
                      {sessionUnexpectedInfo
                        ? 'Unexpected'
                        : scopeMismatchLocation
                          ? 'Out of scope'
                          : 'In scope'}
                    </span>
                  )}
                </div>
              )}

              {showCustodyRow && (
                <div className={styles.smartContextRow}>
                  <span className={styles.smartCustodyGroup}>
                    {details.owner && (
                      <AuditUserCell user={details.owner} size={20} />
                    )}
                    {details.owner && details.department && (
                      <span className={styles.contextDot} aria-hidden="true">·</span>
                    )}
                    {details.department && (
                      <span className={styles.smartDepartment} title={details.department}>
                        <Building2 size={12} aria-hidden="true" className={styles.smartContextIcon} />
                        <span>{details.department}</span>
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {details.highlights.length > 0 && (
            <div
              className={`${styles.smartSpecsStrip} ${
                details.highlights.length === 1
                  ? styles.smartSpecsCols1
                  : details.highlights.length === 2
                    ? styles.smartSpecsCols2
                    : details.highlights.length === 3
                      ? styles.smartSpecsCols3
                      : styles.smartSpecsCols4
              }`}
              data-testid="audit-smart-highlights"
            >
              {details.highlights.map((item) => {
                const toneClass =
                  item.tone === 'danger'
                    ? styles.smartSpecDanger
                    : item.tone === 'warning'
                      ? styles.smartSpecWarning
                      : item.tone === 'success'
                        ? styles.smartSpecSuccess
                        : item.tone === 'info'
                          ? styles.smartSpecInfo
                          : '';
                const isCopied = copiedKey === item.key;
                const meterToneClass =
                  item.meterPercent != null && item.meterPercent >= 95
                    ? styles.smartMeterDanger
                    : item.meterPercent != null && item.meterPercent >= 75
                      ? styles.smartMeterWarning
                      : styles.smartMeterNormal;

                return (
                  <div key={item.key} className={styles.smartSpecCell} title={item.detail || item.value}>
                    <span className={styles.factLabel}>{item.label}</span>
                    {item.copyable ? (
                      <Tooltip title={isCopied ? 'Copied' : `Copy ${item.label}`}>
                        <button
                          type="button"
                          className={`${styles.smartSpecCopyBtn} ${item.mono ? styles.mono : ''} ${toneClass}`}
                          onClick={() => void copyValue(item.key, item.value)}
                        >
                          <span className={styles.factValueText}>{item.value}</span>
                          {isCopied ? (
                            <Check size={11} aria-hidden="true" className={styles.smartCopyDone} />
                          ) : (
                            <Copy size={11} aria-hidden="true" className={styles.smartCopyIcon} />
                          )}
                        </button>
                      </Tooltip>
                    ) : (
                      <span className={`${styles.smartSpecValue} ${item.mono ? styles.mono : ''} ${toneClass}`}>
                        <span className={styles.factValueText}>{item.value}</span>
                      </span>
                    )}
                    {item.meterPercent != null && (
                      <div className={styles.smartMeterTrack} aria-hidden="true">
                        <span
                          className={`${styles.smartMeterFill} ${meterToneClass}`}
                          style={{ width: `${item.meterPercent}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. Verdict Picker + Context-Aware Quick Remarks + Submit Row */}
      {isReadOnly ? (
        <div className={`${styles.smartAlertRow} ${styles.smartAlertInfo}`}>
          <Lock size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>This session is closed and read-only. Start a follow-up session to re-audit.</span>
        </div>
      ) : (
        <div className={styles.verdictBlock}>
          <div
            className={`${styles.resultPicker} ${
              verdictOptions.length === 4 ? styles.resultPicker4 : ''
            }`}
            role="radiogroup"
            aria-label="Audit verdict"
          >
            {verdictOptions.map((option) => {
              const selected = result === option.value;
              const activeClass =
                selected && option.value === 'PASS'
                  ? styles.resultButtonPassActive
                  : selected && (option.value === 'FAIL' || option.value === 'MISSING')
                    ? styles.resultButtonFailActive
                    : selected && option.value === 'NOT_ASSESSED'
                      ? styles.resultButtonNotAssessedActive
                      : '';
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`${styles.resultButton} ${activeClass}`}
                  onClick={() => setResult(option.value)}
                >
                  {option.value === 'PASS' && <CheckCircle2 size={16} aria-hidden="true" />}
                  {option.value === 'FAIL' && <XCircle size={16} aria-hidden="true" />}
                  {option.value === 'NOT_ASSESSED' && <HelpCircle size={16} aria-hidden="true" />}
                  {option.value === 'MISSING' && <Flag size={15} aria-hidden="true" />}
                  <span>{option.label}</span>
                  <span className={styles.resultKbd} aria-hidden="true">
                    {option.shortcut}
                  </span>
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
                    {active ? <Check size={12} aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />}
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
              placeholder="Optional note…"
              maxLength={255}
              allowClear
              size="large"
              style={{ fontSize: 13 }}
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
      )}

      {/* 5. Progressive Disclosure: Prior Audits & Zero-Duplicate Overflow Specs */}
      {(hasExtraInfo || (isOnline && (uidHistory.isFetching || recentAudits.length > 0))) && (
        <div className={styles.disclosureBar}>
          <div className={styles.disclosureActions}>
            {isOnline && (uidHistory.isFetching || recentAudits.length > 0) ? (
              <button
                type="button"
                className={styles.disclosureBtn}
                aria-expanded={historyOpen}
                onClick={() => setHistoryOpen((prev) => !prev)}
              >
                {uidHistory.isFetching ? (
                  <Spin size="small" />
                ) : latestAudit ? (
                  <>
                    <span>
                      Last audit:{' '}
                      <strong className={lastAuditToneClass}>
                        {formatAuditResultLabel(latestAudit.result?.value, latestAudit.result?.label)}
                      </strong>
                      {' · '}
                      {dayjs(latestAudit.audited_at).format('MMM D, YYYY')}
                    </span>
                    {historyOpen ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
                  </>
                ) : null}
              </button>
            ) : (
              <span />
            )}

            {hasExtraInfo && (
              <button
                type="button"
                className={styles.disclosureBtn}
                aria-expanded={specsOpen}
                onClick={() => setSpecsOpen((prev) => !prev)}
              >
                <Info size={13} aria-hidden="true" />
                <span>More specs ({extraCount})</span>
                {specsOpen ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
              </button>
            )}
          </div>

          {specsOpen && hasExtraInfo && (
            <div className={styles.extraSpecsBox}>
              <div className={styles.extraSpecsGrid}>
                {details.extraSpecs.map((spec) => (
                  <div key={spec.label} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <span className={styles.factLabel}>{spec.label}</span>
                    <span
                      className={spec.mono ? styles.mono : undefined}
                      style={{ fontSize: 12, color: 'var(--lm-text)' }}
                    >
                      {spec.value}
                    </span>
                  </div>
                ))}
                {target.uid && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <span className={styles.factLabel}>UID</span>
                    <span className={styles.mono} style={{ fontSize: 11.5, color: 'var(--lm-text-secondary)' }}>
                      {target.uid}
                    </span>
                  </div>
                )}
              </div>
              {details.notes && (
                <div className={styles.extraNotes}>{details.notes}</div>
              )}
            </div>
          )}

          {historyOpen && recentAudits.length > 0 && (
            <div className={styles.historyList}>
              {recentAudits.map((entry) => (
                <div key={entry.id} className={styles.historyRow}>
                  <div className={styles.historyRowMain}>
                    <AuditResultBadge
                      result={entry.result?.value}
                      label={entry.result?.label}
                      compact
                    />
                    <AuditUserCell user={entry.auditor} size={20} emptyLabel="Auditor" />
                    {entry.remarks && (
                      <span className={styles.historyRemark} title={entry.remarks}>
                        {entry.remarks}
                      </span>
                    )}
                  </div>
                  <span className={styles.historyDate}>
                    {dayjs(entry.audited_at).format('MMM D, YYYY HH:mm')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
