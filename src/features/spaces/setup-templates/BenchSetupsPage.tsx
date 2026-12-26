import { useState } from 'react';
import { Button, Input, Popconfirm, Space, type ColumnsType } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { DeleteOutlined, EditOutlined, PlusOutlined, SearchOutlined } from '@/shared/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import type { BenchSetupTemplateRead } from '@/shared/api/generated/api';
import { formatDate } from '@/shared/utils/formatDate';
import { useDeleteSetupTemplateMutation, useSetupTemplatesQuery } from './api';
import { SetupTemplateDialog } from './SetupTemplateDialog';
import styles from './SetupTemplates.module.css';

const PAGE_SIZE = 25;

/** The set-ups benches are checked against: which units, and what is connected to what. */
export default function BenchSetupsPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ template: BenchSetupTemplateRead | null } | null>(null);
  const q = useDebouncedValue(search.trim(), 300);
  const { data, isFetching, isError, error, refetch } = useSetupTemplatesQuery({ q: q || undefined, page, pageSize: PAGE_SIZE });
  const [remove] = useDeleteSetupTemplateMutation();
  const rows = data?.data ?? [];

  const handleDelete = async (template: BenchSetupTemplateRead) => {
    try {
      await remove({ templateId: template.id }).unwrap();
      notify.success('Setup deleted', { description: template.name });
    } catch (failure) {
      notify.error('Unable to delete the setup', { description: getApiErrorMessage(failure, 'Please try again.') });
    }
  };

  const newButton = (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ template: null })}>New setup</Button>
  );
  const columns: ColumnsType<BenchSetupTemplateRead> = [
    {
      title: 'Setup',
      key: 'name',
      render: (_, row) => (
        <span className={styles.name}>
          <strong>{row.name}</strong>
          {row.description && <span className={styles.hint}>{row.description}</span>}
        </span>
      ),
    },
    { title: 'Bench type', key: 'type', width: 180, render: (_, row) => row.bench_type?.name ?? 'Any' },
    { title: 'Unit lines', key: 'items', width: 110, align: 'right', render: (_, row) => row.items.length },
    { title: 'Connections', key: 'connections', width: 120, align: 'right', render: (_, row) => row.connections.length },
    {
      title: 'Status',
      key: 'status',
      width: 130,
      render: (_, row) => <StatusBadge tone={row.is_active ? 'success' : 'neutral'} label={row.is_active ? 'In use' : 'Not offered'} />,
    },
    { title: 'Changed', key: 'updated', width: 130, render: (_, row) => formatDate(row.updated_at) },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, row) => (
        <Space size={4}>
          <Button type="text" size="small" icon={<EditOutlined />} aria-label={`Edit ${row.name}`} onClick={() => setEditing({ template: row })} />
          <Popconfirm
            title={`Delete ${row.name}?`}
            description="Benches that follow it are no longer checked. Their units and connections stay."
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(row)}
          >
            <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`Delete ${row.name}`} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const empty = isError ? (
    <LoadError what="the bench setups" error={error} onRetry={() => void refetch()} />
  ) : isFetching ? (
    <TableSkeleton columns={columns.length} />
  ) : q ? (
    <TableEmpty title="No matching setups" description="Nothing matches the search." action={<Button onClick={() => setSearch('')}>Clear search</Button>} />
  ) : (
    <TableEmpty title="No bench setups yet" description="Describe what a kind of bench needs, then check your benches against it." action={newButton} />
  );

  return (
    <div>
      <PageHeader
        title="Bench setups"
        description="The units a kind of bench needs and what is connected to what. Choose a setup on a bench to see what is missing."
        controls={newButton}
      />
      <div className={styles.toolbar}>
        <Input
          allowClear
          className={styles.search}
          prefix={<SearchOutlined />}
          placeholder="Search setups by name"
          aria-label="Search setups by name"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
        />
      </div>
      {isError && rows.length > 0 && <StaleDataAlert what="the bench setups" onRetry={() => void refetch()} />}
      <Table<BenchSetupTemplateRead>
        className={tableStyles.stackOnPhone}
        rowKey="id"
        columns={stackOnPhone(columns)}
        dataSource={rows}
        loading={isFetching && rows.length > 0}
        locale={{ emptyText: empty }}
        pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, showSizeChanger: false, onChange: setPage, hideOnSinglePage: true }}
      />
      {editing && <SetupTemplateDialog template={editing.template} onClose={() => setEditing(null)} />}
    </div>
  );
}
