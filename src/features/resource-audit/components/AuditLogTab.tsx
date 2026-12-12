import { useState } from 'react';
import {
  Button,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Table,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  Check,
  CheckCircle2,
  Download,
  Edit2,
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
import { AuditResourceBadge, AuditResultBadge } from './AuditBadges';
import styles from '../pages/ResourceAuditPage.module.css';

interface AuditLogTabProps {
  onInspectResource?: (resourceName: string, resourceType?: string) => void;
}

const RESULT_SEGMENT_OPTIONS = [
  { label: 'All', value: 'ALL' },
  { label: 'Pass', value: 'PASS' },
  { label: 'Fail', value: 'FAIL' },
  { label: 'Not assessed', value: 'NOT_ASSESSED' },
];

export function AuditLogTab({ onInspectResource }: AuditLogTabProps) {
  const [search, setSearch] = useState('');
  const [resourceType, setResourceType] = useState<string | undefined>(undefined);
  const [resultFilter, setResultFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<ResourceAuditItemRead | null>(null);
  const [editResult, setEditResult] = useState<AuditResult>('PASS');
  const [editRemarks, setEditRemarks] = useState('');

  const q = useDebouncedValue(search, 350).trim() || undefined;
  const activeResultParam = resultFilter === 'ALL' ? undefined : resultFilter;

  const { data, isFetching, isError, refetch } = useGetAllResourceAuditsQuery({
    q,
    resourceType,
    result: activeResultParam,
    page,
    pageSize,
  });

  const [updateAudit, { isLoading: saving }] = useUpdateResourceAuditMutation();
  const [deleteAudit, { isLoading: deleting }] = useDeleteResourceAuditMutation();

  const hasActiveFilters = Boolean(search.trim() || resourceType || resultFilter !== 'ALL');

  const clearFilters = () => {
    setSearch('');
    setResourceType(undefined);
    setResultFilter('ALL');
    setPage(1);
  };

  const openEdit = (row: ResourceAuditItemRead) => {
    setEditing(row);
    const val = row.result?.value;
    const normalizedResult: AuditResult =
      val === 'PASS' || val === 'FAIL' || val === 'NOT_ASSESSED' ? val : 'PASS';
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
      notify.success('Audit record updated');
    } catch (error) {
      notify.error('Could not update audit record', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
    }
  };

  const handleDelete = async (auditId: number) => {
    try {
      await deleteAudit(auditId).unwrap();
      notify.success('Audit record deleted');
    } catch (error) {
      notify.error('Could not delete audit record', {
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
    link.download = `labmango-audit-log-page-${page}-${dayjs().format('YYYY-MM-DD')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify.success('Audit log CSV exported', {
      key: 'audit-log-export',
      description: `${rows.length} visible ${rows.length === 1 ? 'record' : 'records'} downloaded.`,
    });
  };

  const columns: ColumnsType<ResourceAuditItemRead> = [
    {
      title: 'Audited At',
      dataIndex: 'audited_at',
      key: 'audited_at',
      width: 126,
      render: (value: string) => {
        const dt = dayjs(value);
        return (
          <div className={styles.dateCell} title={dt.format('YYYY-MM-DD HH:mm:ss')}>
            <span className={styles.dateCellPrimary}>{dt.format('MMM D, YYYY')}</span>
            <span className={styles.dateCellSub}>{dt.format('HH:mm')}</span>
          </div>
        );
      },
    },
    {
      title: 'Resource',
      key: 'resource',
      width: 300,
      render: (_: unknown, row) => {
        const name = row.resource?.name || `#${row.resource?.id ?? ''}`;
        return (
          <div className={styles.resourceCell}>
            <AuditResourceBadge type={row.resource?.type} compact />
            <span className={styles.resourceCellName} title={name}>
              {name}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Verdict',
      key: 'result',
      width: 124,
      render: (_: unknown, row) => (
        <AuditResultBadge result={row.result?.value} label={row.result?.label} />
      ),
    },
    {
      title: 'Auditor',
      key: 'auditor',
      width: 136,
      render: (_: unknown, row) => (
        <span style={{ color: 'var(--lm-text-secondary)', fontWeight: 500 }}>
          {userLabel(row.auditor) || '—'}
        </span>
      ),
    },
    {
      title: 'Remarks',
      dataIndex: 'remarks',
      key: 'remarks',
      ellipsis: { showTitle: true },
      render: (remarks?: string) =>
        remarks ? (
          <span style={{ color: 'var(--lm-text-secondary)' }}>{remarks}</span>
        ) : (
          <Typography.Text type="secondary">—</Typography.Text>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 108,
      align: 'right',
      render: (_: unknown, row) => (
        <Space size={2}>
          {onInspectResource && row.resource?.name && (
            <Tooltip title="Open in Scanner to re-audit">
              <Button
                size="small"
                type="text"
                icon={<ScanBarcode size={14} />}
                aria-label={`Re-audit ${row.resource.name}`}
                onClick={() => onInspectResource(row.resource.name, row.resource.type)}
              />
            </Tooltip>
          )}
          <Tooltip title="Edit audit record">
            <Button
              size="small"
              type="text"
              icon={<Edit2 size={14} />}
              aria-label={`Edit audit ${row.id}`}
              onClick={() => openEdit(row)}
            />
          </Tooltip>
          <Popconfirm
            title="Delete audit record?"
            description="This permanently removes the recorded audit entry."
            okText="Delete"
            okButtonProps={{ danger: true, loading: deleting }}
            onConfirm={() => void handleDelete(row.id)}
          >
            <Tooltip title="Delete audit record">
              <Button
                size="small"
                type="text"
                danger
                icon={<Trash2 size={14} />}
                aria-label={`Delete audit ${row.id}`}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const editRemarkChips = QUICK_REMARKS_BY_RESULT[editResult];

  return (
    <div className={styles.registerPanel}>
      <div className={styles.registerHeader}>
        <div className={styles.registerTitleGroup}>
          <h3 className={styles.registerTitle}>Audit History</h3>
          <span className={styles.registerSubtitle} role="status">
            {isError
              ? 'Unable to load records'
              : isFetching
                ? 'Refreshing audit records…'
                : `${total.toLocaleString()} audit record${total === 1 ? '' : 's'}${hasActiveFilters ? ' matching filters' : ''}`}
          </span>
        </div>

        <Segmented
          size="small"
          aria-label="Filter audit log by verdict"
          value={resultFilter}
          options={RESULT_SEGMENT_OPTIONS}
          onChange={(val) => {
            setResultFilter(String(val));
            setPage(1);
          }}
        />
      </div>

      <div className={styles.registerToolbar}>
        <div className={styles.toolbarFilters}>
          <Input
            allowClear
            style={{ flex: '1 1 240px', maxWidth: 340 }}
            prefix={<Search size={14} aria-hidden="true" style={{ color: 'var(--lm-text-tertiary)' }} />}
            placeholder="Search remarks, auditor, or resource…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <Select
            allowClear
            style={{ width: 155 }}
            placeholder="All asset types"
            value={resourceType}
            onChange={(value) => {
              setResourceType(value);
              setPage(1);
            }}
            options={AUDIT_RESOURCE_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          />
          {hasActiveFilters && (
            <Button
              size="middle"
              type="text"
              icon={<RotateCcw size={13} />}
              onClick={clearFilters}
            >
              Reset
            </Button>
          )}
        </div>

        <div className={styles.toolbarActions}>
          <Tooltip title="Export current page to CSV">
            <Button
              icon={<Download size={14} />}
              disabled={rows.length === 0}
              onClick={handleExportCsv}
            >
              Export CSV
            </Button>
          </Tooltip>
          <Button icon={<RefreshCw size={14} />} loading={isFetching} onClick={() => void refetch()}>
            Refresh
          </Button>
        </div>
      </div>

      {isError && (
        <div style={{ padding: '12px 16px 0' }}>
          <InlineAlert
            variant="error"
            title="Unable to load audit log"
            description="Check your connection or permissions and try again."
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
        scroll={{ x: 840 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (count) => `${count.toLocaleString()} audit record${count === 1 ? '' : 's'}`,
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
        okText="Save changes"
        confirmLoading={saving}
        destroyOnHidden
        width={520}
      >
        {editing && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className={styles.editModalAssetBanner}>
              <div className={styles.resourceCell}>
                <AuditResourceBadge type={editing.resource?.type} compact />
                <span className={styles.resourceCellName}>
                  {editing.resource?.name || `#${editing.resource?.id ?? ''}`}
                </span>
              </div>
              <span style={{ fontSize: 12, color: 'var(--lm-text-tertiary)', whiteSpace: 'nowrap' }}>
                {dayjs(editing.audited_at).format('MMM D, YYYY HH:mm')}
              </span>
            </div>

            <div className={styles.verdictBlock}>
              <span className={styles.sectionEyebrow}>Audit Verdict</span>
              <div className={styles.resultPicker} role="radiogroup" aria-label="Edit audit verdict">
                {AUDIT_RESULT_OPTIONS.map((option) => {
                  const selected = editResult === option.value;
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
                      onClick={() => setEditResult(option.value)}
                    >
                      {option.value === 'PASS' && <CheckCircle2 size={15} aria-hidden="true" />}
                      {option.value === 'FAIL' && <XCircle size={15} aria-hidden="true" />}
                      {option.value === 'NOT_ASSESSED' && <HelpCircle size={15} aria-hidden="true" />}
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
                      {active ? <Check size={12} aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />}
                      <span>{chip}</span>
                    </button>
                  );
                })}
              </div>

              <Input.TextArea
                value={editRemarks}
                onChange={(event) => setEditRemarks(event.target.value)}
                placeholder="Optional audit remarks (max 255 characters)…"
                maxLength={255}
                showCount
                autoSize={{ minRows: 2, maxRows: 4 }}
                aria-label="Edit audit remarks"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
