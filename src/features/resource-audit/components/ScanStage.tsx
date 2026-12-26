import { Button } from '@/components/ui/controls';
import { CheckCircle2, ScanBarcode, Zap } from 'lucide-react';
import dayjs from 'dayjs';
import type { AuditSessionRead, AuditSessionSummaryRead } from '@/shared/api/generated/api';
import { AuditResourceBadge } from './AuditBadges';
import {
  type AuditResult,
  type AuditableResourceType,
  type ResolvedAuditTarget,
  type SessionAuditEntry,
} from '../types';
import { formatSessionStatusLabel } from '../utils/auditPresentation';
import { targetKey } from '../utils/auditTargets';
import styles from '../pages/ResourceAuditPage.module.css';
import type { Dispatch, SetStateAction } from 'react';
import type { AuditReconciliationResult } from '../utils/auditReconciliation';

/** Several resources match the scan; the auditor picks one. */
export function ScanMatchList({
  candidates,
  setCandidates,
  focusScanInput,
  candidateIndex,
  setCandidateIndex,
  selectTarget,
}: {
  candidates: ResolvedAuditTarget[];
  setCandidates: (candidates: ResolvedAuditTarget[]) => void;
  focusScanInput: () => void;
  candidateIndex: number;
  setCandidateIndex: (index: number) => void;
  selectTarget: (target: ResolvedAuditTarget, allowRapidPass: boolean) => Promise<unknown>;
}) {
  return (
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
  );
}

/** The last item passed without a review, with a way to correct it. */
export function RapidPassCard({
  lastRapidEntry,
  openTargetForInspection,
}: {
  lastRapidEntry: SessionAuditEntry;
  openTargetForInspection: (target: ResolvedAuditTarget, options: { initialResult: AuditResult }) => void;
}) {
  return (
    <div className={styles.rapidLastCard} data-testid="rapid-pass-hud">
      <div className={styles.rapidLastIdentity}>
        <span className={styles.rapidCheckIcon} aria-hidden="true">
          <CheckCircle2 size={16} />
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
  );
}

/** Nothing scanned yet: what to do, and progress by resource type. */
export function ScanStandby({
  rapidPassMode,
  activeSession,
  isActiveSessionClosed,
  activeSessionSummary,
  reconciliation,
  setScopeType,
}: {
  rapidPassMode: boolean;
  activeSession: AuditSessionRead | null;
  isActiveSessionClosed: boolean;
  activeSessionSummary: AuditSessionSummaryRead | null;
  reconciliation: AuditReconciliationResult;
  setScopeType: Dispatch<SetStateAction<AuditableResourceType | undefined>>;
}) {
  return (
    <div className={styles.standbyMinimal}>
      <span
        className={`${styles.standbyIcon} ${rapidPassMode ? styles.standbyIconRapid : ''}`}
        aria-hidden="true"
      >
        {rapidPassMode ? <Zap size={20} /> : <ScanBarcode size={20} />}
      </span>
      <h2 className={styles.standbyTitle}>
        {activeSession
          ? isActiveSessionClosed
            ? `${activeSession.title} (${formatSessionStatusLabel(activeSession.status?.value)})`
            : rapidPassMode
              ? `Rapid-Pass: ${activeSession.title}`
              : `Scanning: ${activeSession.title}`
          : rapidPassMode
            ? 'Ready for Rapid-Pass scan'
            : 'Ready to scan'}
      </h2>
      <span className={styles.standbySub}>
        {activeSession
          ? isActiveSessionClosed
            ? 'Select any item in the checklist to review its recorded audit'
            : 'Scan a label with a USB scanner or camera, or select a checklist item.'
          : 'Use a USB scanner or camera. Scan a room or bench QR code to audit its setup.'}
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
  );
}
