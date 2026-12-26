import { Button, Dropdown, Select, Tooltip, type MenuProps } from '@/components/ui/controls';
import { CheckCircle2, Download, FolderTree, MoreHorizontal, Play, Plus } from 'lucide-react';
import type { AuditSessionRead, AuditSessionSummaryRead } from '@/shared/api/generated/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { type StartSessionPreset } from './StartAuditSessionModal';
import type { ResolvedAuditTarget, SessionSwitcherGroup } from '../types';
import { formatScopeKindLabel, formatSessionStatusLabel, sessionStatusTone } from '../utils/auditPresentation';
import styles from '../pages/ResourceAuditPage.module.css';

/** The audit session on screen: which one, what can be done with it and how far it is. */
export function AuditSessionBar({
  activeSession,
  setActiveSessionId,
  setActiveTarget,
  sessionSwitcherOptions,
  openStartModal,
  sessionExportMenuItems,
  isActiveSessionOpen,
  setCompleteModalOpen,
  sessionOverflowMenuItems,
  sessionStats,
}: {
  activeSession: AuditSessionRead;
  setActiveSessionId: (id: number | null) => void;
  setActiveTarget: (target: ResolvedAuditTarget | null) => void;
  sessionSwitcherOptions: SessionSwitcherGroup[];
  openStartModal: (preset: StartSessionPreset | null) => void;
  sessionExportMenuItems: MenuProps['items'];
  isActiveSessionOpen: boolean;
  setCompleteModalOpen: (open: boolean) => void;
  sessionOverflowMenuItems: MenuProps['items'];
  sessionStats: AuditSessionRead | AuditSessionSummaryRead | null;
}) {
  const share = (count: number | undefined) => ((count ?? 0) / Math.max(1, sessionStats?.expected_count ?? 1)) * 100;
  const sessionPassPct = share(sessionStats?.pass_count);
  const sessionFailPct = share(sessionStats?.fail_count);
  const sessionMissingPct = share(sessionStats?.missing_count);
  const sessionNotAssessedPct = share(sessionStats?.not_assessed_count);
  return (
    <div
      className={styles.sessionBar}
      role="region"
      aria-label="Active audit session"
      data-testid="active-session-bar"
    >
      <div className={styles.sessionBarHeader}>
        <div className={styles.sessionBarLeft}>
          <Select<number | 'adhoc'>
            size="middle"
            style={{ minWidth: 210, maxWidth: 290 }}
            value={activeSession.id}
            onChange={(val) => {
              if (val === 'adhoc') {
                setActiveSessionId(null);
              } else {
                setActiveSessionId(val);
              }
              setActiveTarget(null);
            }}
            options={sessionSwitcherOptions}
            aria-label="Switch audit session"
          />

          <StatusBadge
            fit
            tone={sessionStatusTone(activeSession.status?.value)}
            label={formatSessionStatusLabel(
              activeSession.status?.value,
              activeSession.status?.label,
            )}
            className={styles.compactStatusBadge}
          />

          <span className={styles.sessionScopeChip}>
            <FolderTree size={14} aria-hidden="true" />
            <span>
              {formatScopeKindLabel(
                activeSession.scope_kind?.value,
                activeSession.scope_kind?.label,
              )}
            </span>
          </span>
        </div>

        <div className={styles.sessionBarActions}>
          <Tooltip title="Start another audit session">
            <Button
              size="middle"
              icon={<Plus size={14} />}
              onClick={() => openStartModal(null)}
              aria-label="Start new audit session"
            >
              New
            </Button>
          </Tooltip>
          <Dropdown menu={{ items: sessionExportMenuItems }} trigger={['click']}>
            <Button size="middle" icon={<Download size={14} />}>
              Export
            </Button>
          </Dropdown>

          {isActiveSessionOpen ? (
            <Button
              size="middle"
              type="primary"
              icon={<CheckCircle2 size={14} />}
              onClick={() => setCompleteModalOpen(true)}
              data-testid="complete-session-btn"
            >
              Complete
            </Button>
          ) : activeSession.status?.value === 'completed'
            && activeSession.missing_count + activeSession.fail_count > 0 ? (
              <Button
                size="middle"
                type="primary"
                icon={<Play size={14} />}
                onClick={() =>
                  openStartModal({
                    scopeKind: 'custom',
                    sourceSessionId: activeSession.id,
                    title: `Follow-up: ${activeSession.title}`,
                  })
                }
              >
                Follow-up ({activeSession.missing_count + activeSession.fail_count})
              </Button>
            ) : null}

          <Dropdown menu={{ items: sessionOverflowMenuItems }} trigger={['click']}>
            <Button
              size="middle"
              icon={<MoreHorizontal size={16} />}
              aria-label="Session options"
            />
          </Dropdown>
        </div>
      </div>

      <div className={styles.sessionProgressRow}>
        <div
          className={styles.sessionProgressTrack}
          role="progressbar"
          aria-label="Session audit progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={sessionStats?.progress_pct ?? 0}
        >
          {sessionPassPct > 0 && (
            <div className={styles.ratioSegPass} style={{ width: `${sessionPassPct}%` }} />
          )}
          {sessionFailPct > 0 && (
            <div className={styles.ratioSegFail} style={{ width: `${sessionFailPct}%` }} />
          )}
          {sessionMissingPct > 0 && (
            <div className={styles.ratioSegWarn} style={{ width: `${sessionMissingPct}%` }} />
          )}
          {sessionNotAssessedPct > 0 && (
            <div className={styles.ratioSegMuted} style={{ width: `${sessionNotAssessedPct}%` }} />
          )}
        </div>

        <div className={styles.sessionLegend}>
          <span className={styles.sessionLegendItem}>
            <span className={`${styles.legendDot} ${styles.legendDotPass}`} aria-hidden="true" />
            <strong>{sessionStats?.pass_count ?? 0}</strong> Pass
          </span>
          <span className={styles.sessionLegendItem}>
            <span className={`${styles.legendDot} ${styles.legendDotFail}`} aria-hidden="true" />
            <strong>{sessionStats?.fail_count ?? 0}</strong> Fail
          </span>
          <span className={styles.sessionLegendItem}>
            <span className={`${styles.legendDot} ${styles.legendDotWarn}`} aria-hidden="true" />
            <strong>{sessionStats?.missing_count ?? 0}</strong> Missing
          </span>
          {(sessionStats?.not_assessed_count ?? 0) > 0 && (
            <span className={styles.sessionLegendItem}>
              <span className={`${styles.legendDot} ${styles.legendDotMuted}`} aria-hidden="true" />
              <strong>{sessionStats?.not_assessed_count ?? 0}</strong> N/A
            </span>
          )}
          {isActiveSessionOpen && (
            <span className={styles.sessionLegendItem}>
              <span className={`${styles.legendDot} ${styles.legendDotPending}`} aria-hidden="true" />
              <strong>{sessionStats?.pending_count ?? 0}</strong> Pending
            </span>
          )}
          {(sessionStats?.unexpected_count ?? 0) > 0 && (
            <span className={`${styles.sessionLegendItem} ${styles.sessionLegendExtra}`}>
              <strong>{sessionStats?.unexpected_count ?? 0}</strong> Extra
            </span>
          )}
        </div>

        <span className={styles.sessionProgressLabel}>
          <strong>{sessionStats?.audited_count ?? 0}</strong>/{sessionStats?.expected_count ?? 0}
          <span className={styles.sessionProgressPct}>{sessionStats?.progress_pct ?? 0}%</span>
        </span>
      </div>
    </div>
  );
}
