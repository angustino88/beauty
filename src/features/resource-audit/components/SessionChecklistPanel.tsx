import { useMemo, useState } from 'react';
import { Button, Input, Segmented, Spin, Tooltip } from 'antd';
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

export function SessionChecklistPanel({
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

  const toggleBranch = (uid: string) => {
    setCollapsedUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const renderTreeNodes = (
    nodes: readonly AuditTreeNode<AuditSessionItemRead>[],
    depth = 0,
  ) =>
    nodes.map((node) => {
      const { item } = node;
      const uidKey = item.resource_uid.toLowerCase();
      const isSelected = normalizedActiveUid === uidKey;
      const hasChildren = node.children.length > 0;
      const isCollapsed = collapsedUids.has(uidKey);
      const isPending = item.status?.value === 'pending';

      return (
        <div key={item.id} className={styles.treeNodeWrap}>
          <div
            className={`${styles.treeRow} ${isSelected ? styles.checklistRowSelected : ''}`}
            style={{ paddingLeft: 10 + depth * 15 }}
          >
            {hasChildren ? (
              <button
                type="button"
                className={styles.treeToggleBtn}
                aria-expanded={!isCollapsed}
                aria-label={isCollapsed ? `Expand ${item.expected_name}` : `Collapse ${item.expected_name}`}
                onClick={() => toggleBranch(uidKey)}
              >
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
              </button>
            ) : (
              <span className={styles.treeLeafSpacer} aria-hidden="true" />
            )}

            <button
              type="button"
              className={styles.checklistRowMain}
              onClick={() =>
                onSelectItem(item, {
                  initialResult: isPending ? 'PASS' : itemStatusToResult(item.status?.value),
                  initialRemarks: item.remarks ?? '',
                })
              }
            >
              <span className={styles.treeRowTitleLine}>
                <AuditResourceBadge type={item.resource_type?.value} compact />
                <span className={styles.checklistRowTitle}>
                  {item.expected_name || item.expected_sku || item.resource_uid.slice(0, 8)}
                </span>
              </span>
              <span className={styles.checklistRowSub}>
                <span className={styles.mono}>
                  {item.expected_sku || item.resource_uid.slice(0, 8)}
                </span>
                {item.remarks ? ` · ${item.remarks}` : ''}
              </span>
            </button>

            <div className={styles.checklistRowRight}>
              {hasChildren && (
                <Tooltip title={`${node.auditedCount} of ${node.expectedCount} items in this branch audited`}>
                  <span
                    className={`${styles.branchProgressPill} ${
                      node.pendingCount === 0 ? styles.branchProgressDone : ''
                    }`}
                  >
                    {node.auditedCount}/{node.expectedCount}
                  </span>
                </Tooltip>
              )}

              {!isPending ? (
                <AuditResultBadge
                  result={item.status?.value?.toUpperCase()}
                  label={item.status?.label}
                  compact
                />
              ) : isOpenSession ? (
                <span className={styles.flagSlot}>
                  <Tooltip title="Flag as Missing">
                    <Button
                      size="small"
                      type="text"
                      danger
                      icon={<Flag size={13} />}
                      aria-label={`Flag ${item.expected_name || item.expected_sku} as missing`}
                      onClick={() =>
                        onSelectItem(item, {
                          initialResult: 'MISSING',
                          initialRemarks: 'Not found at expected location',
                        })
                      }
                    />
                  </Tooltip>
                </span>
              ) : null}
            </div>
          </div>

          {hasChildren && !isCollapsed && (
            <div className={styles.treeChildren}>{renderTreeNodes(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });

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
            {renderTreeNodes(filteredTree)}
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
          {flatRows.map((item) => {
            const isSelected = normalizedActiveUid === item.resource_uid.toLowerCase();
            const isPending = item.status?.value === 'pending';
            const isUnexpected = item.membership?.value === 'unexpected';
            return (
              <div
                key={item.id}
                className={`${styles.checklistRow} ${isSelected ? styles.checklistRowSelected : ''}`}
              >
                <button
                  type="button"
                  className={styles.checklistRowMain}
                  onClick={() =>
                    onSelectItem(item, {
                      initialResult: isPending ? 'PASS' : itemStatusToResult(item.status?.value),
                      initialRemarks: item.remarks ?? '',
                    })
                  }
                >
                  <span className={styles.checklistRowTitle}>
                    {item.expected_name || item.expected_sku || item.resource_uid.slice(0, 8)}
                  </span>
                  <span className={styles.checklistRowSub}>
                    {isUnexpected ? (
                      <span className={styles.unexpectedRowMeta}>
                        <AlertTriangle size={11} aria-hidden="true" />
                        <span>
                          Expected at: {item.expected_location_path || 'Unassigned'}
                        </span>
                      </span>
                    ) : (
                      <>
                        <span className={styles.mono}>
                          {item.expected_sku || item.resource_uid.slice(0, 8)}
                        </span>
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
                      {isOpenSession && (
                        <span className={styles.flagSlot}>
                          <Tooltip title="Flag as Missing">
                            <Button
                              size="small"
                              type="text"
                              danger
                              icon={<Flag size={13} />}
                              aria-label={`Flag ${item.expected_name || item.expected_sku} as missing`}
                              onClick={() =>
                                onSelectItem(item, {
                                  initialResult: 'MISSING',
                                  initialRemarks: 'Not found at expected location',
                                })
                              }
                            />
                          </Tooltip>
                        </span>
                      )}
                    </>
                  ) : (
                    <AuditResultBadge
                      result={item.status?.value?.toUpperCase()}
                      label={item.status?.label}
                      compact
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
