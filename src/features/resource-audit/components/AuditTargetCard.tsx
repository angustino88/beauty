import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Spin, Tooltip } from 'antd';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Database,
  Globe,
  HelpCircle,
  MapPin,
  Plus,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { InlineAlert } from '@/shared/notifications';
import { userLabel } from '@/shared/utils/userRef';
import { useGetResourceAuditsBySkuQuery, useGetResourceAuditsByUidQuery } from '../api';
import {
  AUDIT_RESULT_OPTIONS,
  QUICK_REMARKS_BY_RESULT,
  type AuditResult,
  type ResolvedAuditTarget,
  type SessionAuditEntry,
} from '../types';
import {
  formatAssetStateLabel,
  formatAuditResultLabel,
  getLicenseExpiryMeta,
} from '../utils/auditPresentation';
import {
  hasRemarkChip,
  isShortcutBlockedByUsbBurst,
  toggleRemarkChip,
} from '../utils/parseScanPayload';
import {
  AuditResourceBadge,
  AuditResourceIconTile,
  AuditResultBadge,
} from './AuditBadges';
import styles from '../pages/ResourceAuditPage.module.css';

interface AuditTargetCardProps {
  target: ResolvedAuditTarget;
  isOnline: boolean;
  isSubmitting: boolean;
  duplicateEntry?: SessionAuditEntry;
  initialResult?: AuditResult;
  initialRemarks?: string;
  onRecord: (result: AuditResult, remarks: string) => Promise<void>;
  onClearTarget: () => void;
}

const COMPACT_HISTORY_LIMIT = 2;

export function AuditTargetCard({
  target,
  isOnline,
  isSubmitting,
  duplicateEntry,
  initialResult = 'PASS',
  initialRemarks = '',
  onRecord,
  onClearTarget,
}: AuditTargetCardProps) {
  const [result, setResult] = useState<AuditResult>(initialResult);
  const [remarks, setRemarks] = useState(initialRemarks);
  const [copiedField, setCopiedField] = useState<'sku' | 'uid' | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const lastPrintableKeyMsRef = useRef<number>(0);
  const copyTimerRef = useRef<number | null>(null);

  const uidHistory = useGetResourceAuditsByUidQuery(
    { uid: target.uid ?? '', page: 1, pageSize: 5 },
    { skip: !isOnline || !target.uid },
  );
  const skuHistory = useGetResourceAuditsBySkuQuery(
    { sku: target.sku, page: 1, pageSize: 5 },
    { skip: !isOnline || Boolean(target.uid) || !target.sku },
  );

  const historyQuery = target.uid ? uidHistory : skuHistory;
  const recentAudits = historyQuery.data?.data ?? [];

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const copyValue = useCallback(async (field: 'sku' | 'uid', text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  }, []);

  // Keyboard shortcuts: [1] Pass, [2] Fail, [3] Not Assessed, Ctrl/Cmd+Enter Record, Esc Clear
  // Guarded against rapid USB HID scanner keystroke bursts so barcode digits never flip the verdict.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
      if (targetEl?.closest('.ant-modal, .ant-drawer')) return;

      const inTextInput =
        targetEl?.tagName === 'INPUT'
        || targetEl?.tagName === 'TEXTAREA'
        || targetEl?.isContentEditable;

      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        if (!isSubmitting) {
          void onRecord(result, remarks);
        }
        return;
      }

      if (event.key === 'Escape' && !inTextInput) {
        event.preventDefault();
        onClearTarget();
        return;
      }

      if (inTextInput || event.ctrlKey || event.metaKey || event.altKey) return;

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
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClearTarget, onRecord, remarks, result]);

  const handleToggleRemarkChip = (chip: string) => {
    setRemarks((current) => toggleRemarkChip(current, chip, 255));
  };

  const statusLabel = formatAssetStateLabel(target.status);
  const conditionLabel = formatAssetStateLabel(target.condition);
  const showConditionSeparately =
    Boolean(conditionLabel) && conditionLabel.toLowerCase() !== statusLabel.toLowerCase();
  const expiryMeta = useMemo(
    () => getLicenseExpiryMeta(target.expiresAt),
    [target.expiresAt],
  );

  const recommendedRemarks = QUICK_REMARKS_BY_RESULT[result];
  const latestAudit = recentAudits[0];
  const visibleAudits = showAllHistory
    ? recentAudits
    : recentAudits.slice(0, COMPACT_HISTORY_LIMIT);

  const activeResultLabel = formatAuditResultLabel(result);
  const submitLabel = isOnline
    ? `Record ${activeResultLabel}`
    : `Queue Offline (${activeResultLabel})`;

  return (
    <div className={styles.targetSection} data-testid="audit-target-card">
      {/* Asset Identity Row */}
      <div className={styles.targetIdentityRow}>
        <div className={styles.targetIdentityMain}>
          <AuditResourceIconTile type={target.resourceType} size={18} />
          <div className={styles.targetTitleBlock}>
            <div className={styles.targetBadges}>
              <AuditResourceBadge type={target.resourceType} compact />

              {target.sku && (
                <Tooltip title={copiedField === 'sku' ? 'Copied SKU' : 'Copy SKU'}>
                  <button
                    type="button"
                    className={styles.copyChip}
                    onClick={() => void copyValue('sku', target.sku)}
                  >
                    <span>{target.sku}</span>
                    {copiedField === 'sku' ? (
                      <Check size={11} aria-hidden="true" />
                    ) : (
                      <Copy size={11} aria-hidden="true" />
                    )}
                  </button>
                </Tooltip>
              )}

              {target.uid && (
                <Tooltip title={copiedField === 'uid' ? 'Copied full UID' : `Copy UID: ${target.uid}`}>
                  <button
                    type="button"
                    className={`${styles.copyChip} ${styles.copyChipMuted}`}
                    onClick={() => void copyValue('uid', target.uid ?? '')}
                  >
                    <span>UID {target.uid.slice(0, 8)}</span>
                    {copiedField === 'uid' ? (
                      <Check size={11} aria-hidden="true" />
                    ) : (
                      <Copy size={11} aria-hidden="true" />
                    )}
                  </button>
                </Tooltip>
              )}

              <span className={styles.sourceChip}>
                {target.source === 'catalog' ? (
                  <>
                    <Database size={11} aria-hidden="true" />
                    <span>Cached</span>
                  </>
                ) : target.source === 'lookup' ? (
                  <>
                    <Globe size={11} aria-hidden="true" />
                    <span>Live</span>
                  </>
                ) : (
                  <span>Manual</span>
                )}
              </span>
            </div>

            <h3 className={styles.targetName}>{target.name || target.sku}</h3>
          </div>
        </div>

        <Tooltip title="Dismiss asset (Esc)">
          <Button
            size="small"
            type="text"
            icon={<X size={15} />}
            aria-label="Clear selected resource"
            onClick={onClearTarget}
          >
            Clear
          </Button>
        </Tooltip>
      </div>

      {duplicateEntry && (
        <InlineAlert
          variant="warning"
          title="Already audited in this session"
          description={`Recorded as ${formatAuditResultLabel(duplicateEntry.result)} at ${dayjs(duplicateEntry.auditedAt).format('HH:mm:ss')}. Submitting again creates a follow-up audit record.`}
        />
      )}

      {/* Compact Key Asset Facts */}
      <div className={styles.factsStrip}>
        <div className={styles.factCell}>
          <span className={styles.factLabel}>Location</span>
          <span className={styles.factValueInline} title={target.location || 'Unassigned'}>
            {target.location ? (
              <>
                <MapPin size={12} aria-hidden="true" style={{ color: 'var(--lm-text-tertiary)', flexShrink: 0 }} />
                <span className={styles.factValueText}>{target.location}</span>
              </>
            ) : (
              <span style={{ color: 'var(--lm-text-tertiary)' }}>Unassigned</span>
            )}
          </span>
        </div>

        {(target.resourceType === 'equipment' || Boolean(target.serialNumber)) && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>Serial Number</span>
            <span
              className={`${styles.factValueInline} ${styles.mono}`}
              title={target.serialNumber || undefined}
            >
              {target.serialNumber ? (
                <span className={styles.factValueText}>{target.serialNumber}</span>
              ) : (
                <span style={{ color: 'var(--lm-text-tertiary)' }}>—</span>
              )}
            </span>
          </div>
        )}

        <div className={styles.factCell}>
          <span className={styles.factLabel}>
            {showConditionSeparately ? 'Status & Condition' : 'Status'}
          </span>
          <div className={styles.factValue}>
            {statusLabel ? (
              <StatusBadge
                fit
                status={target.status}
                label={statusLabel}
                className={styles.compactStatusBadge}
              />
            ) : null}
            {showConditionSeparately ? (
              <StatusBadge
                fit
                status={target.condition}
                label={conditionLabel}
                className={styles.compactStatusBadge}
              />
            ) : null}
            {!statusLabel && !conditionLabel && (
              <span style={{ color: 'var(--lm-text-tertiary)' }}>—</span>
            )}
          </div>
        </div>

        {expiryMeta && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>License Expiry</span>
            <div className={styles.factValue}>
              <StatusBadge
                fit
                tone={expiryMeta.tone}
                label={expiryMeta.label}
                title={expiryMeta.detail}
                icon={<CalendarClock size={12} />}
                className={styles.compactStatusBadge}
              />
            </div>
          </div>
        )}
      </div>

      {/* Audit Verdict Selection & Quick Remarks */}
      <div className={styles.verdictBlock}>
        <div className={styles.verdictHeaderRow}>
          <span className={styles.sectionEyebrow}>Audit Verdict</span>
          {latestAudit && isOnline && (
            <span className={styles.historySummaryText}>
              Last: {formatAuditResultLabel(latestAudit.result?.value, latestAudit.result?.label)} ·{' '}
              {dayjs(latestAudit.audited_at).format('MMM D, YYYY')}
            </span>
          )}
        </div>

        <div className={styles.resultPicker} role="radiogroup" aria-label="Audit verdict">
          {AUDIT_RESULT_OPTIONS.map((option) => {
            const selected = result === option.value;
            const activeClass =
              selected && option.value === 'PASS'
                ? styles.resultButtonPassActive
                : selected && option.value === 'FAIL'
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
                <span>{option.label}</span>
                <span className={styles.resultKbd} aria-hidden="true">
                  {option.shortcut}
                </span>
              </button>
            );
          })}
        </div>

        <div className={styles.chipRow} aria-label="Quick audit remarks">
          {recommendedRemarks.map((chip) => {
            const active = hasRemarkChip(remarks, chip);
            return (
              <button
                key={chip}
                type="button"
                aria-pressed={active}
                className={`${styles.remarkChip} ${active ? styles.remarkChipActive : ''}`}
                onClick={() => handleToggleRemarkChip(chip)}
              >
                {active ? <Check size={12} aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />}
                <span>{chip}</span>
              </button>
            );
          })}
        </div>

        <Input.TextArea
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          placeholder="Add optional audit note (max 255 characters)…"
          maxLength={255}
          showCount={remarks.length > 0}
          autoSize={{ minRows: 1, maxRows: 3 }}
          aria-label="Audit remarks"
        />

        <div className={styles.targetActions}>
          <div className={styles.shortcutLegend} aria-hidden="true">
            <span className={styles.shortcutItem}>
              <span className={styles.kbd}>1</span>
              <span className={styles.kbd}>2</span>
              <span className={styles.kbd}>3</span>
              <span>verdict</span>
            </span>
            <span className={styles.shortcutItem}>
              <span className={styles.kbd}>Ctrl</span>
              <span>+</span>
              <span className={styles.kbd}>↵</span>
              <span>record</span>
            </span>
            <span className={styles.shortcutItem}>
              <span className={styles.kbd}>Esc</span>
              <span>clear</span>
            </span>
          </div>

          <Button
            type="primary"
            className={styles.recordBtn}
            icon={<Send size={14} />}
            loading={isSubmitting}
            onClick={() => void onRecord(result, remarks)}
          >
            {submitLabel}
          </Button>
        </div>
      </div>

      {/* Compact Prior Audits History */}
      <div className={styles.historySection}>
        <div className={styles.historyHeader}>
          <div className={styles.historyTitleGroup}>
            <span className={styles.sectionEyebrow}>
              Prior Audits {isOnline && !historyQuery.isFetching ? `(${recentAudits.length})` : ''}
            </span>
            {!isOnline && (
              <span className={styles.historySummaryText}>History loads when back online</span>
            )}
          </div>

          {recentAudits.length > COMPACT_HISTORY_LIMIT && (
            <Button
              size="small"
              type="link"
              style={{ padding: 0, height: 'auto', fontSize: 12 }}
              onClick={() => setShowAllHistory((prev) => !prev)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                {showAllHistory ? (
                  <>
                    <span>Show fewer</span>
                    <ChevronUp size={13} aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span>Show all {recentAudits.length}</span>
                    <ChevronDown size={13} aria-hidden="true" />
                  </>
                )}
              </span>
            </Button>
          )}
        </div>

        {isOnline && historyQuery.isFetching ? (
          <div style={{ padding: '4px 0' }}>
            <Spin size="small" />
          </div>
        ) : visibleAudits.length === 0 ? (
          <span className={styles.historySummaryText}>
            {isOnline
              ? 'No previous audits recorded for this resource.'
              : 'Offline mode active — new audits queue safely for automatic sync.'}
          </span>
        ) : (
          <div className={styles.historyList}>
            {visibleAudits.map((entry) => (
              <div key={entry.id} className={styles.historyRow}>
                <div className={styles.historyRowMain}>
                  <AuditResultBadge
                    result={entry.result?.value}
                    label={entry.result?.label}
                    compact
                  />
                  <span className={styles.historyAuditor}>
                    {userLabel(entry.auditor) || 'Auditor'}
                  </span>
                  {entry.remarks && (
                    <span className={styles.historyRemark} title={entry.remarks}>
                      {entry.remarks}
                    </span>
                  )}
                </div>
                <span className={styles.historyDate}>
                  <Clock size={11} aria-hidden="true" />
                  <span>{dayjs(entry.audited_at).format('MMM D, YYYY HH:mm')}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
