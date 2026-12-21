import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import type { ColumnsType } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { Table } from '@/components/tables/Table';
import { PageHeader } from '@/components/layout/PageHeader';
import type { FiveSTemplateRead } from '@/shared/api/generated/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { useListFiveSTemplatesQuery } from '../api';
import { CreateChecklistModal } from '../components/CreateChecklistModal';
import { FIVE_S_HOME, checklistPath } from '../utils/paths';

/** 5S checklists (managers): what each audit asks, which places it fits and which version is live. */
export default function FiveSChecklistsPage() {
  const [adding, setAdding] = useState(false);
  const { data, isLoading, isFetching } = useListFiveSTemplatesQuery({ includeInactive: true });

  const columns = useMemo<ColumnsType<FiveSTemplateRead>>(
    () => [
      {
        title: 'Checklist',
        key: 'name',
        render: (_, row) => (
          <div className="tw:flex tw:flex-col">
            <Link to={checklistPath(row.id)} className="tw:font-medium tw:text-text-primary tw:hover:underline">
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
        title: '',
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
      <PageHeader
        title={
          <span className="tw:inline-flex tw:items-center tw:gap-3">
            <Link to={FIVE_S_HOME} aria-label="Back to 5S audit" className="tw:inline-flex tw:text-text-secondary">
              <ArrowLeft />
            </Link>
            5S checklists
          </span>
        }
        description="What each audit asks. Changes go into a draft and reach new audits when you publish it; past audits keep the checks they were walked with."
        controls={
          <Button onClick={() => setAdding(true)}>
            <Plus />
            Add checklist
          </Button>
        }
      />
      {isLoading ? (
        <TableSkeleton />
      ) : (
        <Table<FiveSTemplateRead>
          rowKey="id"
          columns={columns}
          dataSource={data ?? []}
          loading={isFetching}
          pagination={false}
          locale={{ emptyText: <TableEmpty title="No checklists yet" description="Add a checklist to start auditing." /> }}
        />
      )}
      {adding && <CreateChecklistModal onClose={() => setAdding(false)} />}
    </div>
  );
}
