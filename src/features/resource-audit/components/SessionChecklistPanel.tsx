import { memo, useCallback, useMemo, useState } from 'react';
import { Input, Segmented, Spin, Tooltip } from 'antd';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flag,
  FolderTree,
  List,
  Search,
} from 'lucide-react';
import dayjs from 'dayjs';
import type { AuditSessionItemRead, AuditSessionRead } from '@/shared/api/generated/api';
import type { AuditResult } from '../types';
import {
  buildSessionHierarchyTree,
  filterSessionTree,
  type AuditTreeNode,
} from '../utils/auditTree';
import { AuditResourceBadge, AuditResultBadge } from './AuditBadges';
import styles from '../pages/ResourceAuditPage.module.css';

type SessionChecklistTab = 'pending' | 'scanned' | 'issues' | 'unexpected';
type ChecklistLayoutMode = 'tree' | 'list';

interface SessionChecklistPanelProps {
  session: AuditSessionRead;
  items: AuditSessionItemRead[];
  isLoading: boolean;
  activeTargetUid: string | null;
  onSelectItem: (
    item: AuditSessionItemRead,
    options?: { initialResult?: AuditResult; initialRemarks?: string },
  ) => void;
}

function itemStatusToResult(status?: string | null): AuditResult {
  switch ((status ?? '').toLowerCase()) {
    case 'pass':
      return 'PASS';
    case 'fail':
      return 'FAIL';
    case 'missing':
      return 'MISSING';
    case 'not_assessed':
      return 'NOT_ASSESSED';
    default:
      return 'PASS';
  }
}

function SessionChecklistPanelImpl({
  session,
  items,
  isLoading,
  activeTargetUid,
  onSelectItem,
}: SessionChecklistPanelProps) {
  const defaultLayout: ChecklistLayoutMode =
    session.scope_kind?.value === 'container' ? 'tree' : 'list';

  const [layoutOverride, setLayoutOverride] = useState<{
    sessionId: number;
    mode: ChecklistLayoutMode;
  } | null>(null);
  const [tab, setTab] = useState<SessionChecklistTab>('pending');
  const [search, setSearch] = useState('');
  const [collapsedUids, setCollapsedUids] = useState<Set<string>>(() => new Set());

  const layoutMode: ChecklistLayoutMode =
    layoutOverride?.sessionId === session.id ? layoutOverride.mode : defaultLayout;

  const isOpenSession = session.status?.value === 'in_progress';
  const normalizedActiveUid = activeTargetUid?.toLowerCase() ?? null;
  const searchNeedle = search.trim().toLowerCase();

  const expectedItems = useMemo(
    () => items.filter((item) => item.membership?.value === 'expected'),
    [items],
  );
  const unexpectedItems = useMemo(
    () => items.filter((item) => item.membership?.value === 'unexpected'),
    [items],
  );

  const pendingItems = useMemo(
    () => expectedItems.filter((item) => item.status?.value === 'pending'),
    [expectedItems],
  );
  const scannedItems = useMemo(
    () => expectedItems.filter((item) => item.status?.value !== 'pending'),
    [expectedItems],
  );
  const issueItems = useMemo(
    () =>
      expectedItems.filter((item) => {
        const st = item.status?.value;
        return st === 'fail' || st === 'missing' || st === 'not_assessed';
      }),
    [expectedItems],
  );

  const matchesSearch = useMemo(
    () => (item: AuditSessionItemRead): boolean => {
      if (!searchNeedle) return true;
      return (
        (item.expected_name ?? '').toLowerCase().includes(searchNeedle)
        || (item.expected_sku ?? '').toLowerCase().includes(searchNeedle)
        || (item.expected_location_path ?? '').toLowerCase().includes(searchNeedle)
        || (item.expected_serial_number ?? '').toLowerCase().includes(searchNeedle)
      );
    },
    [searchNeedle],
  );

  const fullTree = useMemo(() => buildSessionHierarchyTree(expectedItems), [expectedItems]);

  const filteredTree = useMemo(() => {
    const tabMatches = (item: AuditSessionItemRead): boolean => {
      const st = item.status?.value;
      if (tab === 'pending') return st === 'pending' && matchesSearch(item);
      if (tab === 'scanned') return st !== 'pending' && matchesSearch(item);
      if (tab === 'issues') {
        return (st === 'fail' || st === 'missing' || st === 'not_assessed') && matchesSearch(item);
      }
      return false;
    };
    return filterSessionTree(fullTree, tabMatches);
  }, [fullTree, matchesSearch, tab]);

  const flatRows = useMemo(() => {
    const source =
      tab === 'pending'
        ? pendingItems
        : tab === 'scanned'
          ? scannedItems
          : tab === 'issues'
            ? issueItems
            : unexpectedItems;
    return source.filter(matchesSearch);
  }, [issueItems, matchesSearch, pendingItems, scannedItems, tab, unexpectedItems]);

  const toggleBranch = useCallback((uid: string) => {
    setCollapsedUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }, []);

  // Large sessions (thousands of items) would mount thousands of rows at once; render in batches.
  const [renderLimit, setRenderLimit] = useState(ROW_BATCH);
  const [renderLimitKey, setRenderLimitKey] = useState('');
  const limitKey = `${session.id}|${tab}|${layoutMode}|${searchNeedle}`;
  if (limitKey !== renderLimitKey) {
    setRenderLimitKey(limitKey);
    setRenderLimit(ROW_BATCH);
  }

  // Flatten the visible (expanded) part of the tree so it can be rendered in batches.
  const visibleTreeRows = useMemo(() => {
    const out: { node: AuditTreeNode<AuditSessionItemRead>; depth: number }[] = [];
    const walk = (nodes: readonly AuditTreeNode<AuditSessionItemRead>[], depth: number) => {
      for (const node of nodes) {
        out.push({ node, depth });
        if (node.children.length > 0 && !collapsedUids.has(node.item.resource_uid.toLowerCase())) {
          walk(node.children, depth + 1);
        }
      }
    };
    walk(filteredTree, 0);
    return out;
  }, [collapsedUids, filteredTree]);

  const showTree = layoutMode === 'tree' && tab !== 'unexpected';

  return (
    <aside className={styles.checklistRail} aria-label="Session checklist" data-testid="session-checklist">
      <div className={styles.checklistHeader}>
        <div className={styles.checklistTopRow}>
          <h3 className={styles.checklistTitle}>Session Checklist</h3>
          <Segmented
            size="small"
            value={layoutMode}
            onChange={(val) =>
              setLayoutOverride({ sessionId: session.id, mode: val as ChecklistLayoutMode })
            }
            aria-label="Checklist view mode"
            options={[
              {
                value: 'tree',
                label: (
                  <Tooltip title="Hierarchy tree">
                    <span className={styles.viewModeIcon}>
                      <FolderTree size={12} aria-hidden="true" />
                      <span>Tree</span>
                    </span>
                  </Tooltip>
                ),
              },
              {
                value: 'list',
                label: (
                  <Tooltip title="Flat list">
                    <span className={styles.viewModeIcon}>
                      <List size={12} aria-hidden="true" />
                      <span>List</span>
                    </span>
                  </Tooltip>
                ),
              },
            ]}
          />
        </div>

        <Input
          size="small"
          allowClear
          prefix={<Search size={12} aria-hidden="true" style={{ color: 'var(--lm-text-tertiary)' }} />}
          placeholder="Filter checklist…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <Segmented
          block
          size="small"
          value={tab}
          onChange={(val) => setTab(val as SessionChecklistTab)}
          options={[
            { value: 'pending', label: `Pending (${pendingItems.length})` },
            { value: 'scanned', label: `Done (${scannedItems.length})` },
            { value: 'issues', label: `Issues (${issueItems.length})` },
            { value: 'unexpected', label: `Extra (${unexpectedItems.length})` },
          ]}
        />
      </div>

      {isLoading ? (
        <div className={styles.checklistEmpty}>
          <Spin size="small" />
          <span>Loading checklist…</span>
        </div>
      ) : tab === 'pending' && expectedItems.length > 0 && pendingItems.length === 0 ? (
        <div className={styles.checklistComplete}>
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>All {expectedItems.length} expected items audited</span>
        </div>
      ) : showTree ? (
        filteredTree.length === 0 ? (
          <div className={styles.checklistEmpty}>
            <span>No matching items</span>
          </div>
        ) : (
          <div className={styles.checklistList} data-testid="session-checklist-tree">
            {visibleTreeRows.slice(0, renderLimit).map(({ node, depth }) => {
              const uidKey = node.item.resource_uid.toLowerCase();
              return (
                <ChecklistTreeRow
                  key={node.item.id}
                  item={node.item}
                  depth={depth}
                  hasChildren={node.children.length > 0}
                  isCollapsed={collapsedUids.has(uidKey)}
                  isSelected={normalizedActiveUid === uidKey}
                  isOpenSession={isOpenSession}
                  auditedCount={node.auditedCount}
                  expectedCount={node.expectedCount}
                  pendingCount={node.pendingCount}
                  onToggle={toggleBranch}
                  onSelectItem={onSelectItem}
                />
              );
            })}
            <ShowMoreRow
              remaining={visibleTreeRows.length - renderLimit}
              onMore={() => setRenderLimit((n) => n + ROW_BATCH)}
            />
          </div>
        )
      ) : flatRows.length === 0 ? (
        <div className={styles.checklistEmpty}>
          <span>
            {tab === 'unexpected'
              ? 'No unexpected scans'
              : tab === 'issues'
                ? 'No issues recorded'
                : 'No matching items'}
          </span>
        </div>
      ) : (
        <div className={styles.checklistList} data-testid="session-checklist-list">
          {flatRows.slice(0, renderLimit).map((item) => (
            <ChecklistListRow
              key={item.id}
              item={item}
              isSelected={normalizedActiveUid === item.resource_uid.toLowerCase()}
              isOpenSession={isOpenSession}
              onSelectItem={onSelectItem}
            />
          ))}
          <ShowMoreRow
            remaining={flatRows.length - renderLimit}
            onMore={() => setRenderLimit((n) => n + ROW_BATCH)}
          />
        </div>
      )}
    </aside>
  );
}

/** Re-renders only when its own props change (not on every scan-input keystroke of the page). */
export const SessionChecklistPanel = memo(SessionChecklistPanelImpl);

const ROW_BATCH = 300;

type SelectItemHandler = SessionChecklistPanelProps['onSelectItem'];

function selectForInspect(item: AuditSessionItemRead, onSelectItem: SelectItemHandler) {
  const isPending = item.status?.value === 'pending';
  onSelectItem(item, {
    initialResult: isPending ? 'PASS' : itemStatusToResult(item.status?.value),
    initialRemarks: item.remarks ?? '',
  });
}

function selectForMissing(item: AuditSessionItemRead, onSelectItem: SelectItemHandler) {
  onSelectItem(item, { initialResult: 'MISSING', initialRemarks: 'Not found at expected location' });
}

/** Item fields a row displays; rows skip re-rendering when none of them changed. */
function sameRowItem(a: AuditSessionItemRead, b: AuditSessionItemRead): boolean {
  return (
    a === b
    || (a.id === b.id
      && a.status?.value === b.status?.value
      && a.status?.label === b.status?.label
      && a.remarks === b.remarks
      && a.scanned_at === b.scanned_at
      && a.expected_name === b.expected_name
      && a.expected_sku === b.expected_sku
      && a.expected_location_path === b.expected_location_path
      && a.membership?.value === b.membership?.value
      && a.resource_type?.value === b.resource_type?.value)
  );
}

function FlagMissingButton({ item, onSelectItem }: { item: AuditSessionItemRead; onSelectItem: SelectItemHandler }) {
  return (
    <span className={styles.flagSlot}>
      <button
        type="button"
        className={styles.flagBtn}
        title="Flag as Missing"
        aria-label={`Flag ${item.expected_name || item.expected_sku} as missing`}
        onClick={() => selectForMissing(item, onSelectItem)}
      >
        <Flag size={13} aria-hidden="true" />
      </button>
    </span>
  );
}

interface ChecklistTreeRowProps {
  item: AuditSessionItemRead;
  depth: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  isSelected: boolean;
  isOpenSession: boolean;
  auditedCount: number;
  expectedCount: number;
  pendingCount: number;
  onToggle: (uid: string) => void;
  onSelectItem: SelectItemHandler;
}

const ChecklistTreeRow = memo(
  function ChecklistTreeRow({
    item,
    depth,
    hasChildren,
    isCollapsed,
    isSelected,
    isOpenSession,
    auditedCount,
    expectedCount,
    pendingCount,
    onToggle,
    onSelectItem,
  }: ChecklistTreeRowProps) {
    const isPending = item.status?.value === 'pending';
    const label = item.expected_name || item.expected_sku || item.resource_uid.slice(0, 8);
    return (
      <div
        className={`${styles.treeRow} ${isSelected ? styles.checklistRowSelected : ''}`}
        style={{ paddingLeft: 10 + depth * 15 }}
      >
        {hasChildren ? (
          <button
            type="button"
            className={styles.treeToggleBtn}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? `Expand ${label}` : `Collapse ${label}`}
            onClick={() => onToggle(item.resource_uid.toLowerCase())}
          >
            {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        ) : (
          <span className={styles.treeLeafSpacer} aria-hidden="true" />
        )}

        <button type="button" className={styles.checklistRowMain} onClick={() => selectForInspect(item, onSelectItem)}>
          <span className={styles.treeRowTitleLine}>
            <AuditResourceBadge type={item.resource_type?.value} compact />
            <span className={styles.checklistRowTitle}>{label}</span>
          </span>
          <span className={styles.checklistRowSub}>
            <span className={styles.mono}>{item.expected_sku || item.resource_uid.slice(0, 8)}</span>
            {item.remarks ? ` · ${item.remarks}` : ''}
          </span>
        </button>

        <div className={styles.checklistRowRight}>
          {hasChildren && (
            <span
              className={`${styles.branchProgressPill} ${pendingCount === 0 ? styles.branchProgressDone : ''}`}
              title={`${auditedCount} of ${expectedCount} items in this branch audited`}
            >
              {auditedCount}/{expectedCount}
            </span>
          )}
          {!isPending ? (
            <AuditResultBadge result={item.status?.value?.toUpperCase()} label={item.status?.label} compact />
          ) : isOpenSession ? (
            <FlagMissingButton item={item} onSelectItem={onSelectItem} />
          ) : null}
        </div>
      </div>
    );
  },
  (prev, next) =>
    sameRowItem(prev.item, next.item)
    && prev.depth === next.depth
    && prev.hasChildren === next.hasChildren
    && prev.isCollapsed === next.isCollapsed
    && prev.isSelected === next.isSelected
    && prev.isOpenSession === next.isOpenSession
    && prev.auditedCount === next.auditedCount
    && prev.expectedCount === next.expectedCount
    && prev.pendingCount === next.pendingCount
    && prev.onToggle === next.onToggle
    && prev.onSelectItem === next.onSelectItem,
);

interface ChecklistListRowProps {
  item: AuditSessionItemRead;
  isSelected: boolean;
  isOpenSession: boolean;
  onSelectItem: SelectItemHandler;
}

const ChecklistListRow = memo(
  function ChecklistListRow({ item, isSelected, isOpenSession, onSelectItem }: ChecklistListRowProps) {
    const isPending = item.status?.value === 'pending';
    const isUnexpected = item.membership?.value === 'unexpected';
    return (
      <div className={`${styles.checklistRow} ${isSelected ? styles.checklistRowSelected : ''}`}>
        <button type="button" className={styles.checklistRowMain} onClick={() => selectForInspect(item, onSelectItem)}>
          <span className={styles.checklistRowTitle}>
            {item.expected_name || item.expected_sku || item.resource_uid.slice(0, 8)}
          </span>
          <span className={styles.checklistRowSub}>
            {isUnexpected ? (
              <span className={styles.unexpectedRowMeta}>
                <AlertTriangle size={11} aria-hidden="true" />
                <span>Expected at: {item.expected_location_path || 'Unassigned'}</span>
              </span>
            ) : (
              <>
                <span className={styles.mono}>{item.expected_sku || item.resource_uid.slice(0, 8)}</span>
                {item.expected_location_path ? ` · ${item.expected_location_path}` : ''}
                {item.scanned_at ? ` · ${dayjs(item.scanned_at).format('HH:mm')}` : ''}
              </>
            )}
          </span>
        </button>

        <div className={styles.checklistRowRight}>
          {isPending ? (
            <>
              <AuditResourceBadge type={item.resource_type?.value} compact />
              {isOpenSession && <FlagMissingButton item={item} onSelectItem={onSelectItem} />}
            </>
          ) : (
            <AuditResultBadge result={item.status?.value?.toUpperCase()} label={item.status?.label} compact />
          )}
        </div>
      </div>
    );
  },
  (prev, next) =>
    sameRowItem(prev.item, next.item)
    && prev.isSelected === next.isSelected
    && prev.isOpenSession === next.isOpenSession
    && prev.onSelectItem === next.onSelectItem,
);

function ShowMoreRow({ remaining, onMore }: { remaining: number; onMore: () => void }) {
  if (remaining <= 0) return null;
  return (
    <button type="button" className={styles.checklistShowMore} onClick={onMore}>
      Show {Math.min(remaining, ROW_BATCH)} more · {remaining.toLocaleString()} not shown
    </button>
  );
}
