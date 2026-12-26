import { Button, Dropdown, Select, type MenuProps } from '@/components/ui/controls';
import { Download, Play } from 'lucide-react';
import type { AuditSessionRead } from '@/shared/api/generated/api';
import { type StartSessionPreset } from './StartAuditSessionModal';
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  type AuditableResourceType,
  type ResolvedAuditTarget,
  type SessionSwitcherGroup,
} from '../types';
import styles from '../pages/ResourceAuditPage.module.css';
import type { AuditReconciliationResult, ScopeLocationOption } from '../utils/auditReconciliation';

/** Quick scanning without a session: what is in scope and how much of it was scanned. */
export function AdhocScopeBar({
  isOnline,
  openStartModal,
  allSessions,
  openSessions,
  setActiveSessionId,
  setActiveTarget,
  sessionSwitcherOptions,
  scopeLocation,
  setScopeLocation,
  locationOptions,
  scopeType,
  setScopeType,
  reconciliation,
  adHocExportMenuItems,
}: {
  isOnline: boolean;
  openStartModal: (preset: StartSessionPreset | null) => void;
  allSessions: AuditSessionRead[];
  openSessions: AuditSessionRead[];
  setActiveSessionId: (id: number | null) => void;
  setActiveTarget: (target: ResolvedAuditTarget | null) => void;
  sessionSwitcherOptions: SessionSwitcherGroup[];
  scopeLocation: string | undefined;
  setScopeLocation: (location: string | undefined) => void;
  locationOptions: ScopeLocationOption[];
  scopeType: AuditableResourceType | undefined;
  setScopeType: (type: AuditableResourceType | undefined) => void;
  reconciliation: AuditReconciliationResult;
  adHocExportMenuItems: MenuProps['items'];
}) {
  const share = (count: number) => (count / Math.max(1, reconciliation.expectedTotal)) * 100;
  const adHocPassPct = share(reconciliation.passCount);
  const adHocFailPct = share(reconciliation.failCount);
  const adHocWarnPct = share(reconciliation.notAssessedCount);
  return (
    <div
      className={styles.summaryStrip}
      role="region"
      aria-label="Audit session and scope bar"
      data-testid="adhoc-scope-bar"
    >
      <div className={styles.scopeControls}>
        <Button
          type="primary"
          size="middle"
          icon={<Play size={14} />}
          disabled={!isOnline}
          onClick={() => openStartModal(null)}
          data-testid="open-start-session-btn"
        >
          Start audit session
        </Button>

        {allSessions.length > 0 && (
          <Select<number>
            size="middle"
            style={{ minWidth: 185, maxWidth: 245 }}
            placeholder={
              openSessions.length > 0
                ? `Resume open (${openSessions.length})`
                : 'Recent sessions'
            }
            value={undefined}
            onChange={(sid) => {
              setActiveSessionId(sid);
              setActiveTarget(null);
            }}
            options={sessionSwitcherOptions.filter((g) => g.label !== 'Quick mode')}
            aria-label="Resume existing audit session"
          />
        )}

        <Select
          allowClear
          showSearch
          size="middle"
          style={{ minWidth: 165, maxWidth: 215 }}
          placeholder="Quick location"
          value={scopeLocation}
          onChange={setScopeLocation}
          options={locationOptions.map((loc) => ({
            value: loc.value,
            label: `${loc.value} (${loc.count})`,
          }))}
          aria-label="Filter ad-hoc view by location"
        />
        <Select
          allowClear
          size="middle"
          style={{ width: 124 }}
          placeholder="All types"
          value={scopeType}
          onChange={(val) => setScopeType(val as AuditableResourceType | undefined)}
          options={AUDIT_RESOURCE_TYPE_OPTIONS.map((o) => ({
            value: o.value,
            label: o.label,
          }))}
          aria-label="Filter ad-hoc view by asset type"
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
            <span>Unscanned</span>
          </span>
        </div>

        <div className={styles.progressCompact}>
          <div className={styles.progressTrack} aria-hidden="true">
            {adHocPassPct > 0 && (
              <div
                className={styles.ratioSegPass}
                style={{ width: `${adHocPassPct}%` }}
              />
            )}
            {adHocFailPct > 0 && (
              <div
                className={styles.ratioSegFail}
                style={{ width: `${adHocFailPct}%` }}
              />
            )}
            {adHocWarnPct > 0 && (
              <div
                className={styles.ratioSegMuted}
                style={{ width: `${adHocWarnPct}%` }}
              />
            )}
          </div>
          <span className={styles.progressLabel}>
            {reconciliation.auditedCount}/{reconciliation.expectedTotal} (
            {reconciliation.progressPct}%)
          </span>
        </div>

        <Dropdown menu={{ items: adHocExportMenuItems }} trigger={['click']}>
          <Button size="middle" icon={<Download size={14} />}>
            Export
          </Button>
        </Dropdown>
      </div>
    </div>
  );
}
