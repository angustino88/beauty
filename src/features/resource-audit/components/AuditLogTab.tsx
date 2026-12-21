import { useState } from 'react';
import {
  Button,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Tooltip,
  Typography,
} from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { ExpandTableButton } from '@/components/tables/ExpandTableButton';
import type { ColumnsType } from '@/components/ui/controls';
import {
  Check,
  CheckCircle2,
  Download,
  Edit2,
  Flag,
  FolderTree,
  HelpCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  ScanBarcode,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import type { ResourceAuditItemRead } from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { userLabel } from '@/shared/utils/userRef';
import {
  useDeleteResourceAuditMutation,
  useGetAllResourceAuditsQuery,
  useListAuditSessionsQuery,
  useUpdateResourceAuditMutation,
} from '../api';
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  AUDIT_RESULT_OPTIONS,
  QUICK_REMARKS_BY_RESULT,
  type AuditResult,
} from '../types';
import { formatAuditResultLabel } from '../utils/auditPresentation';
import {
  buildAuditLogCsv,
  hasRemarkChip,
  toggleRemarkChip,
} from '../utils/parseScanPayload';
import { AuditResourceBadge, AuditResultBadge, AuditUserCell } from './AuditBadges';
import styles from '../pages/ResourceAuditPage.module.css';
import { countLabel } from '@/shared/utils/countLabel';

interface AuditLogTabProps {
  onInspectResource?: (resourceName: string, resourceType?: string) => void;
  onOpenSession?: (sessionId: number) => void;
}

const RESULT_SEGMENT_OPTIONS = [
  { label: 'All', value: 'ALL' },
  { label: 'Pass', value: 'PASS' },
  { label: 'Fail', value: 'FAIL' },
  { label: 'Missing', value: 'MISSING' },
  { label: 'N/A', value: 'NOT_ASSESSED' },
];

/** Drop the session title the server appends to auto-generated remarks; the session pill already shows it. */
function formatRemarkForSession(remarks: string, sessionName?: string): string {
  if (!sessionName) return remarks;
  const suffix = `: ${sessionName}`;
  return remarks.endsWith(suffix) ? remarks.slice(0, -suffix.length) : remarks;
}

export function AuditLogTab({ onInspectResource, onOpenSession }: AuditLogTabProps) {
  const [search, setSearch] = useState('');
  const [resourceType, setResourceType] = useState<string | undefined>(undefined);
  const [sessionId, setSessionId] = useState<number | undefined>(undefined);
  const [resultFilter, setResultFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<ResourceAuditItemRead | null>(null);
  const [editResult, setEditResult] = useState<AuditResult>('PASS');
  const [editRemarks, setEditRemarks] = useState('');

  const q = useDebouncedValue(search, 350).trim() || undefined;
  const activeResultParam = resultFilter === 'ALL' ? undefined : resultFilter;

  const { data: sessionsData } = useListAuditSessionsQuery({ page: 1, pageSize: 50 });
  const sessions = sessionsData?.data ?? [];
  // Audits in completed/cancelled sessions are locked server-side (409); reflect that in the row actions.
  const closedSessionIds = new Set(
    sessions.filter((s) => s.status?.value !== 'in_progress').map((s) => s.id),
  );

  const { data, isFetching, isError, refetch } = useGetAllResourceAuditsQuery({
    q,
    resourceType,
    sessionId,
    result: activeResultParam,
    page,
    pageSize,
  });

  const [updateAudit, { isLoading: saving }] = useUpdateResourceAuditMutation();
  const [deleteAudit, { isLoading: deleting }] = useDeleteResourceAuditMutation();

  const hasActiveFilters = Boolean(
    search.trim() || resourceType || sessionId != null || resultFilter !== 'ALL',
  );

  const clearFilters = () => {
    setSearch('');
    setResourceType(undefined);
    setSessionId(undefined);
    setResultFilter('ALL');
    setPage(1);
  };

  const openEdit = (row: ResourceAuditItemRead) => {
    setEditing(row);
    const val = row.result?.value;
    const normalizedResult: AuditResult =
      val === 'PASS' || val === 'FAIL' || val === 'MISSING' || val === 'NOT_ASSESSED'
        ? val
        : 'PASS';
    setEditResult(normalizedResult);
    setEditRemarks(row.remarks ?? '');
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    try {
      await updateAudit({
        auditId: editing.id,
        body: {
          result: editResult,
          remarks: editRemarks.trim(),
        },
      }).unwrap();
      setEditing(null);
      notify.success('Audit updated');
    } catch (error) {
      notify.error('Could not update audit', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
    }
  };

  const handleDelete = async (auditId: number) => {
    try {
      await deleteAudit(auditId).unwrap();
      notify.success('Audit deleted');
    } catch (error) {
      notify.error('Could not delete audit', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
    }
  };

  const rows = data?.data ?? [];
  const total = data?.meta?.pagination?.count ?? rows.length;

  const handleExportCsv = () => {
    if (rows.length === 0) return;
    const csv = buildAuditLogCsv(
      rows.map((row) => ({
        id: row.id,
        auditedAt: row.audited_at,
        resourceType: row.resource?.type ?? '',
        resourceName: row.resource?.name ?? `#${row.resource?.id ?? ''}`,
        result: formatAuditResultLabel(row.result?.value, row.result?.label),
        auditor: userLabel(row.auditor) || '',
        remarks: row.remarks ?? '',
      })),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `labmango-audit-log-${dayjs().format('YYYY-MM-DD')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify.success('CSV exported', { key: 'audit-log-export' });
  };

  const columns: ColumnsType<ResourceAuditItemRead> = [
    {
      title: 'Date',
      dataIndex: 'audited_at',
      key: 'audited_at',
      width: 112,
      render: (value: string) => {
        const dt = dayjs(value);
        return (
          <div className={styles.dateCell} title={dt.format('YYYY-MM-DD HH:mm:ss')}>
            <span className={styles.dateCellPrimary}>{dt.format('DD MMM YYYY')}</span>
            <span className={styles.dateCellSub}>{dt.format('HH:mm')}</span>
          </div>
        );
      },
    },
    {
      title: 'Resource',
      key: 'resource',
      width: 248,
      render: (_: unknown, row) => {
        const name = row.resource?.name || `#${row.resource?.id ?? ''}`;
        return (
          <div className={styles.resourceCellStack}>
            <AuditResourceBadge type={row.resource?.type} compact fixedWidth />
            <span className={styles.resourceCellName} title={name}>
              {name}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Result',
      key: 'result',
      width: 108,
      render: (_: unknown, row) => (
        <AuditResultBadge result={row.result?.value} label={row.result?.label} />
      ),
    },
    {
      title: 'Auditor',
      key: 'auditor',
      width: 138,
      render: (_: unknown, row) => <AuditUserCell user={row.auditor} size={24} />,
    },
    {
      title: 'Remarks & session',
      dataIndex: 'remarks',
      key: 'remarks',
      render: (remarks: string | undefined, row) => (
        <div className={styles.auditLogRemarksCell}>
          {row.session && (
            <button
              type="button"
              className={styles.sessionRefPill}
              title={`Open session: ${row.session.name}`}
              onClick={() => onOpenSession?.(row.session!.id)}
            >
              <FolderTree size={14} aria-hidden="true" />
              <span>{row.session.name}</span>
            </button>
          )}
          {remarks ? (
            <span className={styles.auditLogRemarkText} title={remarks}>
              {formatRemarkForSession(remarks, row.session?.name)}
            </span>
          ) : !row.session ? (
            <Typography.Text type="secondary">—</Typography.Text>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 96,
      align: 'right',
      render: (_: unknown, row) => {
        const isLocked = row.session != null && closedSessionIds.has(row.session.id);
        const lockedHint = 'Locked: this audit belongs to a closed session';
        return (
        <Space size={2}>
          {onInspectResource && row.resource?.name && (
            <Tooltip title="Re-audit in Scanner">
              <Button
                size="small"
                type="text"
                icon={<ScanBarcode size={14} />}
                aria-label={`Re-audit ${row.resource.name}`}
                onClick={() => onInspectResource(row.resource.name, row.resource.type)}
              />
            </Tooltip>
          )}
          <Tooltip title={isLocked ? lockedHint : 'Edit'}>
            <Button
              size="small"
              type="text"
              icon={<Edit2 size={14} />}
              aria-label={`Edit audit ${row.id}`}
              disabled={isLocked}
              onClick={() => openEdit(row)}
            />
          </Tooltip>
          <Popconfirm
            title="Delete audit record?"
            okText="Delete"
            okButtonProps={{ danger: true, loading: deleting }}
            disabled={isLocked}
            onConfirm={() => void handleDelete(row.id)}
          >
            <Tooltip title={isLocked ? lockedHint : 'Delete'}>
              <Button
                size="small"
                type="text"
                danger
                disabled={isLocked}
                icon={<Trash2 size={14} />}
                aria-label={`Delete audit ${row.id}`}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
        );
      },
    },
  ];

  const editRemarkChips = QUICK_REMARKS_BY_RESULT[editResult];

  return (
    <div className={styles.registerPanel}>
      <div className={styles.registerToolbar}>
        <div className={styles.toolbarFilters}>
          <Input
            allowClear
            style={{ flex: '1 1 200px', maxWidth: 260 }}
            prefix={<Search size={14} aria-hidden="true" style={{ color: 'var(--lm-text-tertiary)' }} />}
            placeholder="Search resource, auditor, note…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <Select
            allowClear
            style={{ width: 132 }}
            placeholder="All types"
            value={resourceType}
            onChange={(value) => {
              setResourceType(value);
              setPage(1);
            }}
            options={AUDIT_RESOURCE_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          />
          {sessions.length > 0 && (
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: 185 }}
              placeholder="All sessions"
              value={sessionId}
              onChange={(value) => {
                setSessionId(value);
                setPage(1);
              }}
              options={sessions.map((s) => ({ value: s.id, label: s.title }))}
            />
          )}
          <Segmented
            size="small"
            aria-label="Filter by result"
            value={resultFilter}
            options={RESULT_SEGMENT_OPTIONS}
            onChange={(val) => {
              setResultFilter(String(val));
              setPage(1);
            }}
          />
          {hasActiveFilters && (
            <Button size="small" type="text" icon={<RotateCcw size={14} />} onClick={clearFilters}>
              Reset
            </Button>
          )}
        </div>

        <div className={styles.toolbarActions}>
          <Tooltip title="Export CSV">
            <Button
              icon={<Download size={14} />}
              disabled={rows.length === 0}
              onClick={handleExportCsv}
            >
              CSV
            </Button>
          </Tooltip>
          <Tooltip title="Refresh">
            <Button
              icon={<RefreshCw size={14} />}
              loading={isFetching}
              aria-label="Refresh audit log"
              onClick={() => void refetch()}
            />
          </Tooltip>
          <ExpandTableButton<ResourceAuditItemRead>
            iconOnly
            title="Audit log"
            columns={columns}
            rows={rows}
            rowKey={(record) => record.id}
            loading={isFetching}
            pagination={{
              page,
              pageSize,
              total,
              pageSizeOptions: [20, 50, 100],
              onChange: (nextPage, nextSize) => {
                setPage(nextPage);
                setPageSize(nextSize);
              },
            }}
            search={{
              value: search,
              onChange: (value) => {
                setSearch(value);
                setPage(1);
              },
              placeholder: 'Search resource, auditor, note…',
            }}
            itemLabel="record"
            itemPlural="records"
          />
        </div>
      </div>

      {isError && (
        <div style={{ padding: '12px 14px 0' }}>
          <InlineAlert
            variant="error"
            title="Unable to load audit log"
            onRetry={() => void refetch()}
          />
        </div>
      )}

      <Table<ResourceAuditItemRead>
        className={styles.auditTable}
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={isFetching}
        size="middle"
        scroll={{ x: 760 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (count, range) => `${range[0]}–${range[1]} of ${countLabel(count, 'record')}`,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />

      <Modal
        title={`Edit Audit #${editing?.id ?? ''}`}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => void handleSaveEdit()}
        okText="Save"
        confirmLoading={saving}
        destroyOnHidden
        width={540}
      >
        {editing && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className={styles.editModalAssetBanner}>
              <div className={styles.resourceCell}>
                <AuditResourceBadge type={editing.resource?.type} compact />
                <span className={styles.resourceCellName}>
                  {editing.resource?.name || `#${editing.resource?.id ?? ''}`}
                </span>
              </div>
              <span style={{ fontSize: 'var(--lm-text-xs)', color: 'var(--lm-text-tertiary)', whiteSpace: 'nowrap' }}>
                {dayjs(editing.audited_at).format('DD MMM YYYY, HH:mm')}
              </span>
            </div>

            <div className={styles.verdictBlock}>
              <div
                className={`${styles.resultPicker} ${styles.resultPicker4}`}
                role="radiogroup"
                aria-label="Edit verdict"
              >
                {AUDIT_RESULT_OPTIONS.map((option) => {
                  const selected = editResult === option.value;
                  const activeClass =
                    selected && option.value === 'PASS'
                      ? styles.resultButtonPassActive
                      : selected && option.value === 'FAIL'
                        ? styles.resultButtonFailActive
                        : selected && option.value === 'MISSING'
                        ? styles.resultButtonMissingActive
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
                      onClick={() => setEditResult(option.value)}
                    >
                      {option.value === 'PASS' && <CheckCircle2 size={16} aria-hidden="true" />}
                      {option.value === 'FAIL' && <XCircle size={16} aria-hidden="true" />}
                      {option.value === 'NOT_ASSESSED' && <HelpCircle size={16} aria-hidden="true" />}
                      {option.value === 'MISSING' && <Flag size={14} aria-hidden="true" />}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.chipRow}>
                {editRemarkChips.map((chip) => {
                  const active = hasRemarkChip(editRemarks, chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      aria-pressed={active}
                      className={`${styles.remarkChip} ${active ? styles.remarkChipActive : ''}`}
                      onClick={() => setEditRemarks((cur) => toggleRemarkChip(cur, chip, 255))}
                    >
                      {active ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                      <span>{chip}</span>
                    </button>
                  );
                })}
              </div>

              <Input.TextArea
                value={editRemarks}
                onChange={(event) => setEditRemarks(event.target.value)}
                placeholder="Optional note…"
                maxLength={255}
                autoSize={{ minRows: 2, maxRows: 4 }}
                aria-label="Edit remarks"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
