import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { ColumnsType } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { Table } from '@/components/tables/Table';
import type { FiveSTemplateRead } from '@/shared/api/generated/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { useListFiveSTemplatesQuery } from '../api';
import { FiveSHeader } from '../components/FiveSHeader';
import { CreateChecklistModal } from '../components/CreateChecklistModal';
import { checklistPath } from '../utils/paths';

/** 5S checklists (managers): what each audit asks, which places it fits and which version is live. */
export default function FiveSChecklistsPage() {
  const [adding, setAdding] = useState(false);
  const { data, error, isFetching, refetch } = useListFiveSTemplatesQuery({ includeInactive: true });

  const columns = useMemo<ColumnsType<FiveSTemplateRead>>(
    () => [
      {
        title: 'Checklist',
        key: 'name',
        render: (_, row) => (
          <div className="tw:flex tw:flex-col">
            <Link to={checklistPath(row.id)} className="tw:font-medium tw:text-foreground tw:hover:underline">
              {row.name}
            </Link>
            <span className="tw:text-xs tw:text-text-secondary">{row.code}</span>
          </div>
        ),
      },
      {
        title: 'Places',
        key: 'targets',
        render: (_, row) => row.target_types.map((kind) => kind?.label).filter(Boolean).join(', '),
      },
      {
        title: 'Live version',
        key: 'published',
        width: 170,
        render: (_, row) =>
          row.published_version ? (
            <span className="tw:tabular-nums">
              v{row.published_version.version} · {row.published_version.check_count} checks
            </span>
          ) : (
            <span className="tw:text-text-tertiary">Not published yet</span>
          ),
      },
      {
        title: 'Status',
        key: 'status',
        width: 130,
        render: (_, row) =>
          row.is_active ? <StatusBadge tone="success" label="In use" fit /> : <StatusBadge tone="neutral" label="Switched off" fit />,
      },
      {
        title: <span className="tw:sr-only">Actions</span>,
        key: 'open',
        width: 90,
        render: (_, row) => (
          <Button variant="ghost" size="sm" asChild>
            <Link to={checklistPath(row.id)}>Open</Link>
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <FiveSHeader
        description="What each audit asks. Changes go into a draft and reach new audits when you publish it; past audits keep the checks they were walked with."
        controls={
          <Button onClick={() => setAdding(true)}>
            <Plus />
            Add checklist
          </Button>
        }
      />
      {error && !isFetching && Boolean(data?.length) && <StaleDataAlert what="the checklists" onRetry={() => void refetch()} />}
      {isFetching && !data ? (
        <TableSkeleton />
      ) : (
        <Table<FiveSTemplateRead>
          scroll={{ x: 640 }}
          rowKey="id"
          columns={columns}
          dataSource={data ?? []}
          loading={isFetching}
          pagination={false}
          locale={{ emptyText: error ? <LoadError what="the checklists" error={error} onRetry={() => void refetch()} /> : <TableEmpty title="No checklists yet" description="Add a checklist to start auditing." /> }}
        />
      )}
      {adding && <CreateChecklistModal onClose={() => setAdding(false)} />}
    </div>
  );
}
