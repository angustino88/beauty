import { useEffect, useState } from 'react';
import { Button, Input, Space, Spin, Tag, Typography } from 'antd';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  MapPin,
  Send,
  XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import { InlineAlert } from '@/shared/notifications';
import { userLabel } from '@/shared/utils/userRef';
import { useGetResourceAuditsBySkuQuery, useGetResourceAuditsByUidQuery } from '../api';
import {
  AUDIT_RESULT_OPTIONS,
  QUICK_AUDIT_REMARKS,
  type AuditResult,
  type ResolvedAuditTarget,
  type SessionAuditEntry,
} from '../types';
import styles from '../pages/ResourceAuditPage.module.css';

interface AuditTargetCardProps {
  target: ResolvedAuditTarget;
  isOnline: boolean;
  isSubmitting: boolean;
  duplicateEntry?: SessionAuditEntry;
  onRecord: (result: AuditResult, remarks: string) => Promise<void>;
  onClearTarget: () => void;
}

const RESULT_TAG_COLOR: Record<string, string> = {
  PASS: 'success',
  FAIL: 'error',
  NOT_ASSESSED: 'warning',
};

function formatResultLabel(value?: string, label?: string): string {
  if (label) return label;
  if (value === 'PASS') return 'Pass';
  if (value === 'FAIL') return 'Fail';
  if (value === 'NOT_ASSESSED') return 'Not assessed';
  return value || 'Unknown';
}

export function AuditTargetCard({
  target,
  isOnline,
  isSubmitting,
  duplicateEntry,
  onRecord,
  onClearTarget,
}: AuditTargetCardProps) {
  const [result, setResult] = useState<AuditResult>('PASS');
  const [remarks, setRemarks] = useState('');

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

  // Keyboard shortcuts [1] Pass, [2] Fail, [3] Not Assessed, Ctrl/Cmd+Enter Submit
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const targetEl = event.target instanceof HTMLElement ? event.target : null;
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

      if (inTextInput || event.ctrlKey || event.metaKey || event.altKey) return;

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
  }, [isSubmitting, onRecord, remarks, result]);

  const appendRemarkChip = (chip: string) => {
    setRemarks((current) => {
      const trimmed = current.trim();
      if (!trimmed) return chip;
      if (trimmed.toLowerCase().includes(chip.toLowerCase())) return current;
      const joined = `${trimmed}; ${chip}`;
      return joined.slice(0, 255);
    });
  };

  return (
    <div className={styles.targetCard} data-testid="audit-target-card">
      <div className={styles.targetHeader}>
        <div className={styles.targetTitleGroup}>
          <div className={styles.targetBadges}>
            <Tag color="purple" style={{ marginInlineEnd: 0, textTransform: 'capitalize' }}>
              {target.resourceType}
            </Tag>
            {target.sku && (
              <Tag className={styles.mono} style={{ marginInlineEnd: 0 }}>
                {target.sku}
              </Tag>
            )}
            <Tag
              color={target.source === 'catalog' ? 'geekblue' : target.source === 'lookup' ? 'cyan' : 'default'}
              style={{ marginInlineEnd: 0 }}
            >
              {target.source === 'catalog'
                ? 'Offline catalog match'
                : target.source === 'lookup'
                  ? 'Live server match'
                  : 'Manual SKU'}
            </Tag>
          </div>
          <h3 className={styles.targetName}>{target.name || target.sku}</h3>
        </div>

        <Button size="small" onClick={onClearTarget}>
          Clear
        </Button>
      </div>

      {duplicateEntry && (
        <InlineAlert
          variant="warning"
          title="Already audited in this session"
          description={`Recorded as ${formatResultLabel(duplicateEntry.result)} at ${dayjs(duplicateEntry.auditedAt).format('HH:mm:ss')}. Submitting again will record a new audit entry.`}
        />
      )}

      <div className={styles.metaGrid}>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Location</span>
          <span className={styles.metaValue} title={target.location || 'Unassigned'}>
            {target.location ? (
              <Space size={4}>
                <MapPin size={12} aria-hidden="true" />
                <span>{target.location}</span>
              </Space>
            ) : (
              '—'
            )}
          </span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Serial Number</span>
          <span className={`${styles.metaValue} ${styles.mono}`} title={target.serialNumber || ''}>
            {target.serialNumber || '—'}
          </span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Status / Condition</span>
          <span className={styles.metaValue}>
            {[target.status, target.condition].filter(Boolean).join(' · ') || '—'}
          </span>
        </div>
        {target.uid && (
          <div className={styles.metaItem} style={{ gridColumn: '1 / -1' }}>
            <span className={styles.metaLabel}>Resource UID (Idempotent Target)</span>
            <span className={`${styles.metaValue} ${styles.mono}`} title={target.uid}>
              {target.uid}
            </span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span className={styles.metaLabel}>Audit Result</span>
        <div className={styles.resultPicker} role="radiogroup" aria-label="Audit result">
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
                <span className={styles.kbdHint}>{option.shortcut}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.chipRow} aria-label="Quick audit remarks">
          {QUICK_AUDIT_REMARKS.map((chip) => (
            <button
              key={chip}
              type="button"
              className={styles.remarkChip}
              onClick={() => appendRemarkChip(chip)}
            >
              + {chip}
            </button>
          ))}
        </div>

        <Input.TextArea
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          placeholder="Optional audit remarks (max 255 characters)..."
          maxLength={255}
          showCount
          autoSize={{ minRows: 2, maxRows: 4 }}
          aria-label="Audit remarks"
        />

        <div className={styles.targetActions}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Shortcuts: <strong>1</strong> Pass · <strong>2</strong> Fail · <strong>3</strong> Not assessed · <strong>Ctrl+Enter</strong> Record
          </Typography.Text>
          <Button
            type="primary"
            size="large"
            icon={<Send size={15} />}
            loading={isSubmitting}
            onClick={() => void onRecord(result, remarks)}
          >
            {isOnline ? 'Record Audit' : 'Queue Offline Audit'}
          </Button>
        </div>
      </div>

      <div className={styles.historySection}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h4 className={styles.sectionTitle}>Previous Audits</h4>
          {!isOnline && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              History loads when online
            </Typography.Text>
          )}
        </div>
        {isOnline && historyQuery.isFetching ? (
          <div style={{ padding: '8px 0' }}>
            <Spin size="small" />
          </div>
        ) : recentAudits.length === 0 ? (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {isOnline ? 'No previous audits recorded for this resource.' : 'Offline mode — scans are queued with idempotency keys.'}
          </Typography.Text>
        ) : (
          recentAudits.map((entry) => (
            <div key={entry.id} className={styles.historyRow}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <Space size={6} wrap>
                  <Tag
                    color={RESULT_TAG_COLOR[entry.result?.value ?? ''] ?? 'default'}
                    style={{ marginInlineEnd: 0 }}
                  >
                    {formatResultLabel(entry.result?.value, entry.result?.label)}
                  </Tag>
                  <span style={{ fontWeight: 500, color: 'var(--lm-text)' }}>
                    {userLabel(entry.auditor) || 'Auditor'}
                  </span>
                </Space>
                {entry.remarks && (
                  <span style={{ color: 'var(--lm-text-secondary)' }}>{entry.remarks}</span>
                )}
              </div>
              <Space size={4} style={{ color: 'var(--lm-text-tertiary)', whiteSpace: 'nowrap' }}>
                <Clock size={12} aria-hidden="true" />
                <span>{dayjs(entry.audited_at).format('MMM D, YYYY HH:mm')}</span>
              </Space>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
