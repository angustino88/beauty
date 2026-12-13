import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Spin, Tooltip } from 'antd';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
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
  /** Non-null when the scanned item belongs to a different location than the active audit scope. */
  scopeMismatchLocation?: string | null;
  initialResult?: AuditResult;
  initialRemarks?: string;
  onRecord: (result: AuditResult, remarks: string) => Promise<void>;
  onClearTarget: () => void;
}

export function AuditTargetCard({
  target,
  isOnline,
  isSubmitting,
  duplicateEntry,
  scopeMismatchLocation,
  initialResult = 'PASS',
  initialRemarks = '',
  onRecord,
  onClearTarget,
}: AuditTargetCardProps) {
  const [result, setResult] = useState<AuditResult>(initialResult);
  const [remarks, setRemarks] = useState(initialRemarks);
  const [copiedSku, setCopiedSku] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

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

  const copySku = useCallback(async () => {
    const val = target.sku || target.uid;
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedSku(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedSku(false), 1400);
    } catch {
      // Clipboard unavailable
    }
  }, [target.sku, target.uid]);

  // Keyboard shortcuts: [1] Pass, [2] Fail, [3] Not Assessed, Ctrl/Cmd+Enter Record, Esc Clear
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

  const statusLabel = formatAssetStateLabel(target.status);
  const conditionLabel = formatAssetStateLabel(target.condition);
  const showConditionSeparately =
    Boolean(conditionLabel)
    && conditionLabel.toLowerCase() !== statusLabel.toLowerCase()
    && conditionLabel.toLowerCase() !== 'operational';

  const expiryMeta = useMemo(
    () => getLicenseExpiryMeta(target.expiresAt),
    [target.expiresAt],
  );

  const recommendedRemarks = QUICK_REMARKS_BY_RESULT[result];
  const latestAudit = recentAudits[0];
  const activeResultLabel = formatAuditResultLabel(result);

  return (
    <div className={styles.targetSection} data-testid="audit-target-card">
      {/* Clean Identity Header */}
      <div className={styles.targetIdentityRow}>
        <div className={styles.targetIdentityMain}>
          <AuditResourceIconTile type={target.resourceType} size={18} />
          <div className={styles.targetTitleBlock}>
            <div className={styles.targetBadges}>
              <AuditResourceBadge type={target.resourceType} compact />
              {target.sku && (
                <Tooltip title={copiedSku ? 'Copied' : 'Copy SKU'}>
                  <button type="button" className={styles.copyChip} onClick={() => void copySku()}>
                    <span>{target.sku}</span>
                    {copiedSku ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                  </button>
                </Tooltip>
              )}
            </div>
            <h3 className={styles.targetName}>{target.name || target.sku}</h3>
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

      {scopeMismatchLocation && (
        <InlineAlert
          variant="warning"
          title={`Outside "${scopeMismatchLocation}" scope`}
          description={`Expected location: ${target.location || 'Unassigned'}.`}
        />
      )}

      {duplicateEntry && (
        <InlineAlert
          variant="warning"
          title={`Already audited as ${formatAuditResultLabel(duplicateEntry.result)} at ${dayjs(duplicateEntry.auditedAt).format('HH:mm:ss')}`}
        />
      )}

      {/* Compact Single-Row Facts */}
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
              <span style={{ color: 'var(--lm-text-tertiary)' }}>—</span>
            )}
          </span>
        </div>

        {target.serialNumber && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>Serial</span>
            <span className={`${styles.factValueInline} ${styles.mono}`} title={target.serialNumber}>
              <span className={styles.factValueText}>{target.serialNumber}</span>
            </span>
          </div>
        )}

        <div className={styles.factCell}>
          <span className={styles.factLabel}>Status</span>
          <div className={styles.factValue}>
            {statusLabel ? (
              <StatusBadge
                fit
                status={target.status}
                label={statusLabel}
                className={styles.compactStatusBadge}
              />
            ) : (
              <span style={{ color: 'var(--lm-text-tertiary)' }}>—</span>
            )}
            {showConditionSeparately && (
              <StatusBadge
                fit
                status={target.condition}
                label={conditionLabel}
                className={styles.compactStatusBadge}
              />
            )}
          </div>
        </div>

        {expiryMeta && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>Expiry</span>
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

      {/* Verdict Picker + Compact Note/Submit Row */}
      <div className={styles.verdictBlock}>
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

      {/* Collapsible Prior Audits Disclosure */}
      {isOnline && (historyQuery.isFetching || recentAudits.length > 0) && (
        <div className={styles.historyToggleRow}>
          <button
            type="button"
            className={styles.historyToggleBtn}
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((prev) => !prev)}
          >
            <span>
              {historyQuery.isFetching ? (
                <Spin size="small" />
              ) : latestAudit ? (
                <>
                  Last audit: <strong>{formatAuditResultLabel(latestAudit.result?.value, latestAudit.result?.label)}</strong>
                  {' · '}
                  {dayjs(latestAudit.audited_at).format('MMM D, YYYY')}
                  {recentAudits.length > 1 ? ` (${recentAudits.length} total)` : ''}
                </>
              ) : null}
            </span>
            {!historyQuery.isFetching && (
              historyOpen ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>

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
