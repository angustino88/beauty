import { memo, useMemo, useState } from 'react';
import { Button, Popconfirm, Segmented, Tooltip } from '@/components/ui/controls';
import { AlertCircle, CheckCircle2, Clock, CloudCheck, Flag, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import type { CatalogResource, SessionAuditEntry } from '../types';
import type { AuditReconciliationResult } from '../utils/auditReconciliation';
import { AuditResourceBadge, AuditResultBadge } from './AuditBadges';
import { CHECKLIST_ROW_BATCH, ChecklistShowMore } from './ChecklistShowMore';
import styles from '../pages/ResourceAuditPage.module.css';

type ChecklistView = 'missing' | 'scanned' | 'issues';

export interface AdhocChecklistPanelProps {
  reconciliation: AuditReconciliationResult;
  issues: readonly SessionAuditEntry[];
  /** Lower-cased key of the item currently open in the card (uid, else sku, else name). */
  activeTargetKey: string | null;
  canReset: boolean;
  onReset: () => void;
  /** Open a catalog item; `flagMissing` pre-selects the Missing verdict. */
  onInspectCatalogItem: (item: CatalogResource, flagMissing: boolean) => void;
  onInspectEntry: (entry: SessionAuditEntry) => void;
}

function entryKey(entry: SessionAuditEntry): string {
  const { target } = entry;
  return (target.uid || target.sku || target.name).toLowerCase();
}

/**
 * Checklist rail for ad-hoc audits. Memoized, with memoized rows rendered in batches, so typing
 * or scanning does not rebuild one row per catalog item on every keystroke.
 */
export const AdhocChecklistPanel = memo(function AdhocChecklistPanel({
  reconciliation,
  issues,
  activeTargetKey,
  canReset,
  onReset,
  onInspectCatalogItem,
  onInspectEntry,
}: AdhocChecklistPanelProps) {
  const [view, setView] = useState<ChecklistView>('missing');
  const [renderLimit, setRenderLimit] = useState(CHECKLIST_ROW_BATCH);
  const [renderLimitView, setRenderLimitView] = useState<ChecklistView>(view);
  if (renderLimitView !== view) {
    setRenderLimitView(view);
    setRenderLimit(CHECKLIST_ROW_BATCH);
  }
  const showMore = () => setRenderLimit((n) => n + CHECKLIST_ROW_BATCH);

  const outOfScopeIds = useMemo(
    () => new Set(reconciliation.outOfScopeEntries.map((e) => e.localId)),
    [reconciliation.outOfScopeEntries],
  );

  const { missingItems, auditedEntries } = reconciliation;

  return (
    <aside className={styles.checklistRail} aria-label="Inventory checklist">
      <div className={styles.checklistHeader}>
        <div className={styles.checklistTopRow}>
          <h3 className={styles.checklistTitle}>Inventory Checklist</h3>
          <Popconfirm
            title="Reset ad-hoc run?"
            description="Server audit records are kept."
            okText="Reset"
            onConfirm={onReset}
            disabled={!canReset}
          >
            <Tooltip title="Reset ad-hoc run">
              <Button
                size="small"
                type="text"
                icon={<Trash2 size={14} />}
                aria-label="Reset current audit run"
                disabled={!canReset}
              />
            </Tooltip>
          </Popconfirm>
        </div>

        <Segmented
          block
          size="small"
          value={view}
          onChange={(val) => setView(val as ChecklistView)}
          options={[
            { value: 'missing', label: `Pending (${reconciliation.missingCount})` },
            { value: 'scanned', label: `Scanned (${reconciliation.auditedCount})` },
            { value: 'issues', label: `Issues (${issues.length})` },
          ]}
        />
      </div>

      {view === 'missing' && (
        reconciliation.expectedTotal === 0 ? (
          <div className={styles.checklistEmpty}>
            <span>No items in scope</span>
          </div>
        ) : missingItems.length === 0 ? (
          <div className={styles.checklistComplete}>
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>All {reconciliation.expectedTotal} items audited</span>
          </div>
        ) : (
          <div className={styles.checklistList}>
            {missingItems.slice(0, renderLimit).map((item) => (
              <PendingRow
                key={item.uid}
                item={item}
                isSelected={activeTargetKey === item.uid.toLowerCase()}
                onInspect={onInspectCatalogItem}
              />
            ))}
            <ChecklistShowMore remaining={missingItems.length - renderLimit} onMore={showMore} />
          </div>
        )
      )}

      {view === 'scanned' && (
        auditedEntries.length === 0 ? (
          <div className={styles.checklistEmpty}>
            <span>No scanned items yet</span>
          </div>
        ) : (
          <div className={styles.checklistList}>
            {auditedEntries.slice(0, renderLimit).map((entry) => (
              <ScannedRow
                key={entry.localId}
                entry={entry}
                isSelected={activeTargetKey === entryKey(entry)}
                onInspect={onInspectEntry}
              />
            ))}
            <ChecklistShowMore remaining={auditedEntries.length - renderLimit} onMore={showMore} />
          </div>
        )
      )}

      {view === 'issues' && (
        issues.length === 0 ? (
          <div className={styles.checklistEmpty}>
            <span>No issues recorded</span>
          </div>
        ) : (
          <div className={styles.checklistList}>
            {issues.slice(0, renderLimit).map((entry) => (
              <IssueRow
                key={entry.localId}
                entry={entry}
                isOutOfScope={outOfScopeIds.has(entry.localId)}
                isSelected={activeTargetKey === entryKey(entry)}
                onInspect={onInspectEntry}
              />
            ))}
            <ChecklistShowMore remaining={issues.length - renderLimit} onMore={showMore} />
          </div>
        )
      )}
    </aside>
  );
});

const PendingRow = memo(function PendingRow({
  item,
  isSelected,
  onInspect,
}: {
  item: CatalogResource;
  isSelected: boolean;
  onInspect: (item: CatalogResource, flagMissing: boolean) => void;
}) {
  const label = item.name || item.sku;
  return (
    <div className={`${styles.checklistRow} ${isSelected ? styles.checklistRowSelected : ''}`}>
      <button type="button" className={styles.checklistRowMain} onClick={() => onInspect(item, false)}>
        <span className={styles.checklistRowTitle}>{label}</span>
        <span className={styles.checklistRowSub}>
          <span className={styles.mono}>{item.sku || item.uid.slice(0, 8)}</span>
          {item.location ? ` · ${item.location}` : ''}
        </span>
      </button>
      <div className={styles.checklistRowRight}>
        <AuditResourceBadge type={item.resourceType} compact />
        <span className={styles.flagSlot}>
          <button
            type="button"
            className={styles.flagBtn}
            title="Flag as Missing"
            aria-label={`Flag ${label} as missing`}
            onClick={() => onInspect(item, true)}
          >
            <Flag size={14} aria-hidden="true" />
          </button>
        </span>
      </div>
    </div>
  );
});

const ScannedRow = memo(function ScannedRow({
  entry,
  isSelected,
  onInspect,
}: {
  entry: SessionAuditEntry;
  isSelected: boolean;
  onInspect: (entry: SessionAuditEntry) => void;
}) {
  return (
    <div className={`${styles.checklistRow} ${isSelected ? styles.checklistRowSelected : ''}`}>
      <button type="button" className={styles.checklistRowMain} onClick={() => onInspect(entry)}>
        <span className={styles.checklistRowTitle}>{entry.target.name || entry.target.sku}</span>
        <span className={styles.checklistRowSub}>
          <span className={styles.mono}>{entry.target.sku || entry.target.uid?.slice(0, 8)}</span>
          {' · '}
          {dayjs(entry.auditedAt).format('HH:mm:ss')}
        </span>
      </button>
      <div className={styles.checklistRowRight}>
        {entry.syncStatus === 'queued' ? (
          <span title="Queued offline" className={styles.syncIconQueued}>
            <Clock size={14} aria-label="Queued" />
          </span>
        ) : entry.syncStatus === 'error' ? (
          <span title={entry.errorMessage || 'Sync error'} className={styles.syncIconError}>
            <AlertCircle size={14} aria-label="Error" />
          </span>
        ) : (
          <CloudCheck size={14} className={styles.syncIconSynced} aria-hidden="true" />
        )}
        <AuditResultBadge result={entry.result} compact />
      </div>
    </div>
  );
});

const IssueRow = memo(function IssueRow({
  entry,
  isOutOfScope,
  isSelected,
  onInspect,
}: {
  entry: SessionAuditEntry;
  isOutOfScope: boolean;
  isSelected: boolean;
  onInspect: (entry: SessionAuditEntry) => void;
}) {
  return (
    <div className={`${styles.checklistRow} ${isSelected ? styles.checklistRowSelected : ''}`}>
      <button type="button" className={styles.checklistRowMain} onClick={() => onInspect(entry)}>
        <span className={styles.checklistRowTitle}>{entry.target.name || entry.target.sku}</span>
        <span className={styles.checklistRowSub}>
          {isOutOfScope
            ? `Outside scope · ${entry.target.location || 'Unassigned'}`
            : entry.remarks || entry.target.sku}
        </span>
      </button>
      <div className={styles.checklistRowRight}>
        <AuditResultBadge result={entry.result} compact />
      </div>
    </div>
  );
});
