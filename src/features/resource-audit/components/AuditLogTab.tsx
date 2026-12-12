import { useState } from 'react';
import { Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Edit2, RefreshCw, Search, Trash2 } from 'lucide-react';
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
  type AuditResult,
} from '../types';
import styles from '../pages/ResourceAuditPage.module.css';

const RESULT_COLOR: Record<string, string> = {
  PASS: 'success',
  FAIL: 'error',
  NOT_ASSESSED: 'warning',
};

interface EditAuditValues {
  result: AuditResult;
  remarks?: string;
}

export function AuditLogTab() {
  const [search, setSearch] = useState('');
  const [resourceType, setResourceType] = useState<string | undefined>(undefined);
  const [resultFilter, setResultFilter] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<ResourceAuditItemRead | null>(null);
  const [form] = Form.useForm<EditAuditValues>();

  const q = useDebouncedValue(search, 350).trim() || undefined;

  const { data, isFetching, isError, refetch } = useGetAllResourceAuditsQuery({
    q,
    resourceType,
    result: resultFilter,
    page,
    pageSize,
  });

  const [updateAudit, { isLoading: saving }] = useUpdateResourceAuditMutation();
  const [deleteAudit, { isLoading: deleting }] = useDeleteResourceAuditMutation();

  const openEdit = (row: ResourceAuditItemRead) => {
    setEditing(row);
    const val = row.result?.value;
    const normalizedResult: AuditResult =
      val === 'PASS' || val === 'FAIL' || val === 'NOT_ASSESSED' ? val : 'PASS';
    form.setFieldsValue({
      result: normalizedResult,
      remarks: row.remarks ?? '',
    });
  };

  const handleSaveEdit = async (values: EditAuditValues) => {
    if (!editing) return;
    try {
      await updateAudit({
        auditId: editing.id,
        body: {
          result: values.result,
          remarks: values.remarks?.trim() ?? '',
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

  const columns: ColumnsType<ResourceAuditItemRead> = [
    {
      title: 'Audited At',
      dataIndex: 'audited_at',
      key: 'audited_at',
      width: 170,
      render: (value: string) => (
        <span style={{ whiteSpace: 'nowrap' }}>
          {dayjs(value).format('MMM D, YYYY HH:mm')}
        </span>
      ),
    },
    {
      title: 'Resource',
      key: 'resource',
      render: (_: unknown, row) => (
        <Space size={8} wrap>
          <Tag color="purple" style={{ marginInlineEnd: 0, textTransform: 'capitalize' }}>
            {row.resource?.type || 'resource'}
          </Tag>
          <span style={{ fontWeight: 600 }}>{row.resource?.name || `#${row.resource?.id ?? ''}`}</span>
        </Space>
      ),
    },
    {
      title: 'Result',
      key: 'result',
      width: 140,
      render: (_: unknown, row) => (
        <Tag
          color={RESULT_COLOR[row.result?.value ?? ''] ?? 'default'}
          style={{ marginInlineEnd: 0 }}
        >
          {row.result?.label || row.result?.value || '—'}
        </Tag>
      ),
    },
    {
      title: 'Auditor',
      key: 'auditor',
      width: 180,
      render: (_: unknown, row) => userLabel(row.auditor) || '—',
    },
    {
      title: 'Remarks',
      dataIndex: 'remarks',
      key: 'remarks',
      render: (remarks?: string) =>
        remarks ? remarks : <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 110,
      align: 'right',
      render: (_: unknown, row) => (
        <Space size={4}>
          <Button
            size="small"
            type="text"
            icon={<Edit2 size={14} />}
            aria-label={`Edit audit ${row.id}`}
            onClick={() => openEdit(row)}
          />
          <Popconfirm
            title="Delete audit record?"
            description="This permanently removes the recorded audit entry."
            okText="Delete"
            okButtonProps={{ danger: true, loading: deleting }}
            onConfirm={() => void handleDelete(row.id)}
          >
            <Button
              size="small"
              type="text"
              danger
              icon={<Trash2 size={14} />}
              aria-label={`Delete audit ${row.id}`}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const rows = data?.data ?? [];
  const total = data?.meta?.pagination?.count ?? rows.length;

  return (
    <div className={styles.panel}>
      <div className={styles.toolbar}>
        <Input
          allowClear
          style={{ flex: '1 1 260px', maxWidth: 360 }}
          prefix={<Search size={14} aria-hidden="true" />}
          placeholder="Search remarks, auditor, or resource ID..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          style={{ width: 160 }}
          placeholder="All types"
          value={resourceType}
          onChange={(value) => {
            setResourceType(value);
            setPage(1);
          }}
          options={AUDIT_RESOURCE_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />
        <Select
          allowClear
          style={{ width: 160 }}
          placeholder="All results"
          value={resultFilter}
          onChange={(value) => {
            setResultFilter(value);
            setPage(1);
          }}
          options={AUDIT_RESULT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />
        <Button icon={<RefreshCw size={14} />} loading={isFetching} onClick={() => void refetch()}>
          Refresh
        </Button>
      </div>

      {isError && (
        <InlineAlert
          variant="error"
          title="Unable to load audit log"
          description="Check your connection or permissions and try again."
          onRetry={() => void refetch()}
        />
      )}

      <Table<ResourceAuditItemRead>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={isFetching}
        size="middle"
        scroll={{ x: 820 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showTotal: (count) => `${count} audit record${count === 1 ? '' : 's'}`,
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
        onOk={() => form.submit()}
        okText="Save changes"
        confirmLoading={saving}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(values) => void handleSaveEdit(values)}>
          <Form.Item name="result" label="Result" rules={[{ required: true }]}>
            <Select
              options={AUDIT_RESULT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            />
          </Form.Item>
          <Form.Item name="remarks" label="Remarks">
            <Input.TextArea maxLength={255} showCount autoSize={{ minRows: 2, maxRows: 4 }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
