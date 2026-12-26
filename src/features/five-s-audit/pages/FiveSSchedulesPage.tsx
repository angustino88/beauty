import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Segmented, type ColumnsType } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { Table } from '@/components/tables/Table';
import type { FiveSScheduleRead } from '@/shared/api/generated/api';
import { confirmAction, getApiErrorMessage, notify } from '@/shared/notifications';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { formatDate } from '@/shared/utils/formatDate';
import { useListFiveSSchedulesQuery, useUpdateFiveSScheduleMutation } from '../api';
import { FiveSHeader } from '../components/FiveSHeader';
import { ScheduleModal } from '../components/ScheduleModal';
import { targetTypeLabel } from '../utils/targets';

const PAGE_SIZE = 50;

/** 5S schedules (managers): which places are audited how often, by whom in turn, and how many were missed. */
export default function FiveSSchedulesPage() {
  const [active, setActive] = useState<'active' | 'off'>('active');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<FiveSScheduleRead | null | undefined>(undefined);
  const [update] = useUpdateFiveSScheduleMutation();
  const { data, error, isFetching, refetch } = useListFiveSSchedulesQuery({ isActive: active === 'active', page, pageSize: PAGE_SIZE });

  const columns = useMemo<ColumnsType<FiveSScheduleRead>>(() => {
    const toggle = (schedule: FiveSScheduleRead) => {
      const turnOn = !schedule.is_active;
      const run = async () => {
        try {
          await update({ id: schedule.id, body: { is_active: turnOn } }).unwrap();
          notify.success(turnOn ? 'Schedule switched on' : 'Schedule switched off');
        } catch (error) {
          notify.error('The schedule was not changed', { description: getApiErrorMessage(error, 'Please try again.') });
        }
      };
      if (turnOn) void run();
      else
        confirmAction({
          title: `Switch off the schedule for ${schedule.target.name}?`,
          description: 'No new audits are created. An audit already scheduled stays open for its auditor.',
          confirmText: 'Switch off',
          variant: 'warning',
          onConfirm: run,
        });
    };
    return [
      {
        title: 'Place',
        key: 'target',
        render: (_, row) => (
          <div className="tw:flex tw:flex-col">
            <span className="tw:font-medium">{row.target.name}</span>
            <span className="tw:text-xs tw:text-text-secondary">
              {targetTypeLabel(row.target.type)}
              {row.target_location ? ` · ${row.target_location}` : ''}
            </span>
          </div>
        ),
      },
      { title: 'Checklist', key: 'template', render: (_, row) => row.template.name },
      { title: 'How often', key: 'cadence', width: 140, render: (_, row) => row.cadence.label },
      { title: 'Next due', key: 'due', width: 130, render: (_, row) => <span className="tw:tabular-nums">{formatDate(row.next_due_date)}</span> },
      {
        title: 'Auditors',
        key: 'rotation',
        render: (_, row) =>
          row.rotation.length ? (
            row.rotation.map((user) => user.display_name || user.username).join(', ')
          ) : (
            <span className="tw:text-text-tertiary">The place's owner</span>
          ),
      },
      {
        title: 'Missed',
        key: 'missed',
        width: 90,
        render: (_, row) => <span className={row.missed_count ? 'tw:font-semibold tw:text-danger-fg' : 'tw:tabular-nums'}>{row.missed_count}</span>,
      },
      {
        title: <span className="tw:sr-only">Actions</span>,
        key: 'actions',
        width: 200,
        render: (_, row) => (
          <div className="tw:flex tw:justify-end tw:gap-1">
            {row.is_active && (
              <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
                Edit
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => toggle(row)}>
              {row.is_active ? 'Switch off' : 'Switch on'}
            </Button>
          </div>
        ),
      },
    ];
  }, [update]);

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <FiveSHeader
        description="Places audited on a regular rhythm. Each audit appears a few days before it is due and goes to the next auditor in turn."
        controls={
          <Button onClick={() => setEditing(null)}>
            <Plus />
            Add schedule
          </Button>
        }
      />
      <Segmented<'active' | 'off'>
        className="tw:self-start"
        value={active}
        onChange={(value) => {
          setActive(value);
          setPage(1);
        }}
        options={[
          { value: 'active', label: 'Active' },
          { value: 'off', label: 'Switched off' },
        ]}
      />
      {error && !isFetching && Boolean(data?.rows.length) && <StaleDataAlert what="the schedules" onRetry={() => void refetch()} />}
      {isFetching && !data ? (
        <TableSkeleton />
      ) : (
        <Table<FiveSScheduleRead>
          scroll={{ x: 900 }}
          rowKey="id"
          columns={columns}
          dataSource={data?.rows ?? []}
          loading={isFetching}
          pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.count ?? 0, hideOnSinglePage: true, onChange: setPage }}
          locale={{
            emptyText: error ? <LoadError what="the schedules" error={error} onRetry={() => void refetch()} /> : (
              <TableEmpty
                title={active === 'active' ? 'No schedules yet' : 'No switched-off schedules'}
                description="Add a schedule to have audits created on a rhythm."
              />
            ),
          }}
        />
      )}
      {editing !== undefined && <ScheduleModal key={editing?.id ?? 'new'} schedule={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}
