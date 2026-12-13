import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Image, Input, Spin, Tooltip } from 'antd';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  Info,
  MapPin,
  Plus,
  Send,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { InlineAlert } from '@/shared/notifications';
import { useGetResourceAuditsBySkuQuery, useGetResourceAuditsByUidQuery } from '../api';
import { useAuditResourceDetails } from '../hooks/useAuditResourceDetails';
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
  AuditUserCell,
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
  const [specsOpen, setSpecsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const lastPrintableKeyMsRef = useRef<number>(0);
  const copyTimerRef = useRef<number | null>(null);

  const { details, isLoadingDetails } = useAuditResourceDetails(target, isOnline);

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
      if (targetEl?.closest('.ant-modal, .ant-drawer, .ant-image-preview-root')) return;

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

  const statusLabel = formatAssetStateLabel(details.status);
  const conditionLabel = formatAssetStateLabel(details.condition);
  const showConditionSeparately =
    Boolean(conditionLabel)
    && conditionLabel.toLowerCase() !== statusLabel.toLowerCase()
    && conditionLabel.toLowerCase() !== 'operational';

  const recommendedRemarks = QUICK_REMARKS_BY_RESULT[result];
  const latestAudit = recentAudits[0];
  const activeResultLabel = formatAuditResultLabel(result);

  const hasExtraInfo =
    details.extraSpecs.length > 0 || Boolean(details.notes) || Boolean(target.uid);

  return (
    <div className={styles.targetSection} data-testid="audit-target-card">
      {/* Resource Identity Header (Photo Thumbnail / Type Icon + Name + Model Subtitle) */}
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
                <Tooltip title={copiedSku ? 'Copied' : 'Copy SKU'}>
                  <button type="button" className={styles.copyChip} onClick={() => void copySku()}>
                    <span>{target.sku}</span>
                    {copiedSku ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                  </button>
                </Tooltip>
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

      {/* Active Loan Alert (when equipment is currently loaned out) */}
      {details.activeLoan && (
        <div
          className={`${styles.loanBanner} ${details.activeLoan.isOverdue ? styles.loanBannerOverdue : ''}`}
          role="status"
        >
          <span className={styles.loanBannerLeft}>
            {details.activeLoan.isOverdue ? (
              <AlertTriangle size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
            ) : (
              <UserCheck size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
            )}
            <span>
              <strong>{details.activeLoan.isOverdue ? 'Loan overdue' : 'On loan'}:</strong>{' '}
              {details.activeLoan.borrowerName}
            </span>
          </span>
          {details.activeLoan.dueLabel && (
            <span style={{ fontWeight: 600 }}>Due {details.activeLoan.dueLabel}</span>
          )}
        </div>
      )}

      {scopeMismatchLocation && (
        <InlineAlert
          variant="warning"
          title={`Outside "${scopeMismatchLocation}" scope`}
          description={`Expected location: ${details.location || 'Unassigned'}.`}
        />
      )}

      {duplicateEntry && (
        <InlineAlert
          variant="warning"
          title={`Already audited as ${formatAuditResultLabel(duplicateEntry.result)} at ${dayjs(duplicateEntry.auditedAt).format('HH:mm:ss')}`}
        />
      )}

      {/* Structured Resource Information Grid */}
      <div className={styles.factsStrip} data-testid="audit-resource-info">
        <div className={styles.factCell}>
          <span className={styles.factLabel}>Location</span>
          <span className={styles.factValueInline} title={details.location || 'Unassigned'}>
            {details.location ? (
              <>
                <MapPin size={12} aria-hidden="true" style={{ color: 'var(--lm-text-tertiary)', flexShrink: 0 }} />
                <span className={styles.factValueText}>{details.location}</span>
              </>
            ) : (
              <span style={{ color: 'var(--lm-text-tertiary)' }}>—</span>
            )}
          </span>
        </div>

        {(details.owner || details.department) && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>{details.owner ? 'Owner' : 'Department'}</span>
            <div className={styles.factValueInline}>
              {details.owner ? (
                <AuditUserCell user={details.owner} size={20} />
              ) : (
                <span className={styles.factValueText} title={details.department}>
                  {details.department}
                </span>
              )}
            </div>
          </div>
        )}

        <div className={styles.factCell}>
          <span className={styles.factLabel}>Status</span>
          <div className={styles.factValue}>
            {statusLabel ? (
              <StatusBadge
                fit
                status={details.status}
                label={statusLabel}
                className={styles.compactStatusBadge}
              />
            ) : (
              <span style={{ color: 'var(--lm-text-tertiary)' }}>—</span>
            )}
            {showConditionSeparately && (
              <StatusBadge
                fit
                status={details.condition}
                label={conditionLabel}
                className={styles.compactStatusBadge}
              />
            )}
            {details.calibrationBadge && (
              <StatusBadge
                fit
                tone={details.calibrationBadge.tone}
                label={details.calibrationBadge.label}
                title={details.calibrationBadge.detail}
                className={styles.compactStatusBadge}
              />
            )}
            {details.expiryBadge && (
              <StatusBadge
                fit
                tone={details.expiryBadge.tone}
                label={details.expiryBadge.label}
                title={details.expiryBadge.detail}
                icon={<CalendarClock size={12} />}
                className={styles.compactStatusBadge}
              />
            )}
          </div>
        </div>

        {details.serialNumber && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>Serial</span>
            <span className={`${styles.factValueInline} ${styles.mono}`} title={details.serialNumber}>
              <span className={styles.factValueText}>{details.serialNumber}</span>
            </span>
          </div>
        )}

        {details.owner && details.department && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>Department</span>
            <span className={styles.factValueInline} title={details.department}>
              <span className={styles.factValueText}>{details.department}</span>
            </span>
          </div>
        )}

        {details.primaryMetric && (
          <div className={styles.factCell}>
            <span className={styles.factLabel}>{details.primaryMetric.label}</span>
            <span
              className={`${styles.factValueInline} ${details.primaryMetric.mono ? styles.mono : ''}`}
              title={details.primaryMetric.value}
            >
              <span className={styles.factValueText}>{details.primaryMetric.value}</span>
            </span>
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

      {/* Collapsible Resource Specs & Prior Audits Bar */}
      {(hasExtraInfo || (isOnline && (historyQuery.isFetching || recentAudits.length > 0))) && (
        <div className={styles.disclosureBar}>
          <div className={styles.disclosureActions}>
            {isOnline && (historyQuery.isFetching || recentAudits.length > 0) ? (
              <button
                type="button"
                className={styles.disclosureBtn}
                aria-expanded={historyOpen}
                onClick={() => setHistoryOpen((prev) => !prev)}
              >
                {historyQuery.isFetching ? (
                  <Spin size="small" />
                ) : latestAudit ? (
                  <>
                    <span>
                      Last audit: <strong>{formatAuditResultLabel(latestAudit.result?.value, latestAudit.result?.label)}</strong>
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
                <span>More details</span>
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
