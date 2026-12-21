import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Input, Segmented, Select, type ColumnsType } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { PageHeader } from '@/components/layout/PageHeader';
import type { FiveSFixRead } from '@/shared/api/generated/api';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { formatDate } from '@/shared/utils/formatDate';
import { useListFiveSFixesQuery } from '../api';
import { FixStatusBadge } from '../components/FiveSBadges';
import { FixDrawer } from '../components/FixDrawer';
import { FIVE_S_HOME } from '../utils/paths';

type Scope = 'mine' | 'all';
const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'done', label: 'Done, to verify' },
  { value: 'verified', label: 'Verified' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: '', label: 'Any status' },
];

/** 5S fixes: what to put right, where, by whom and by when, overdue first. Notification links open one fix. */
export default function FiveSFixesPage() {
  const [params, setParams] = useSearchParams();
  const openId = params.get('open') && /^\d+$/.test(params.get('open')!) ? Number(params.get('open')) : null;
  const [scope, setScope] = useState<Scope>(params.get('mine') ? 'mine' : 'all');
  const [status, setStatus] = useState('open');
  const [overdueOnly, setOverdueOnly] = useState(Boolean(params.get('overdue')));
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching } = useListFiveSFixesQuery({
    isMine: scope === 'mine',
    status: status || undefined,
    isOverdue: overdueOnly ? true : undefined,
    q,
    page,
    pageSize: 25,
  });

  const setOpen = (id: number | null) => {
    const next = new URLSearchParams(params);
    if (id === null) next.delete('open');
    else next.set('open', String(id));
    setParams(next, { replace: true });
  };

  const columns = useMemo<ColumnsType<FiveSFixRead>>(
    () => [
      {
        title: 'Fix',
        key: 'title',
        render: (_, fix) => (
          <div className="tw:flex tw:flex-col">
            <span className="tw:font-medium">
              {fix.title}
              {fix.kind.value === 'red_tag' && <span className="tw:ml-2 tw:text-xs tw:text-danger-fg">Red tag</span>}
            </span>
            <span className="tw:truncate tw:text-xs tw:text-text-secondary">{fix.check_prompt}</span>
          </div>
        ),
      },
      {
        title: 'Where',
        key: 'target',
        render: (_, fix) => (
          <div className="tw:flex tw:flex-col">
            <span>{fix.target.name}</span>
            {fix.target_location && <span className="tw:text-xs tw:text-text-secondary">{fix.target_location}</span>}
          </div>
        ),
      },
      { title: 'Owner', key: 'owner', render: (_, fix) => fix.owner.display_name || fix.owner.username },
      {
        title: 'Due',
        key: 'due',
        render: (_, fix) => <span className={fix.is_overdue ? 'tw:text-danger-fg tw:tabular-nums' : 'tw:tabular-nums'}>{formatDate(fix.due_date)}</span>,
      },
      { title: 'Status', key: 'status', render: (_, fix) => <FixStatusBadge status={fix.status} overdue={fix.is_overdue} fit /> },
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
            5S fixes
          </span>
        }
        description="What audits found to put right: who does it, by when, and the photo that shows it done."
      />
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <Segmented<Scope>
          value={scope}
          onChange={(value) => {
            setScope(value);
            setPage(1);
          }}
          options={[
            { value: 'mine', label: 'Mine' },
            { value: 'all', label: 'All I can see' },
          ]}
        />
        <Select<string>
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={STATUS_OPTIONS}
          style={{ width: 180 }}
        />
        <Segmented<string>
          value={overdueOnly ? 'overdue' : 'any'}
          onChange={(value) => {
            setOverdueOnly(value === 'overdue');
            setPage(1);
          }}
          options={[
            { value: 'any', label: 'Any due date' },
            { value: 'overdue', label: 'Overdue' },
          ]}
        />
        <Input.Search placeholder="Search fixes" allowClear onSearch={(value) => setQ(value.trim())} style={{ width: 240 }} />
      </div>
      {isLoading ? (
        <TableSkeleton />
      ) : (
        <Table<FiveSFixRead>
          rowKey="id"
          columns={columns}
          dataSource={data?.rows ?? []}
          loading={isFetching}
          onRow={(fix) => ({ onClick: () => setOpen(fix.id), className: 'tw:cursor-pointer' })}
          locale={{ emptyText: <TableEmpty title={scope === 'mine' ? 'No fixes for you' : 'No fixes match'} description="Fixes are raised from a check during or after an audit." /> }}
          pagination={{ current: page, pageSize: 25, total: data?.count ?? 0, onChange: setPage }}
        />
      )}
      <FixDrawer key={openId ?? 'none'} fixId={openId} onClose={() => setOpen(null)} />
    </div>
  );
}
