import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Input, Segmented, Select, type ColumnsType } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { Table } from '@/components/tables/Table';
import { PageHeader } from '@/components/layout/PageHeader';
import type { FiveSOverviewRowRead, FiveSTargetTypeEnum } from '@/shared/api/generated/api';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { formatDate } from '@/shared/utils/formatDate';
import { usePermission } from '@/features/auth/hooks/useCan';
import { useListFiveSOverviewQuery } from '../api';
import { AuditStatusBadge, ScoreCell } from '../components/FiveSBadges';
import { StartFiveSAuditModal } from '../components/StartFiveSAuditModal';
import { auditPath } from '../utils/paths';

const TYPE_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'room', label: 'Rooms' },
  { value: 'station', label: 'Stations' },
  { value: 'bench', label: 'Benches' },
];
const BAND_OPTIONS = [
  { value: '', label: 'Any band' },
  { value: 'poor', label: 'Poor' },
  { value: 'needs_work', label: 'Needs work' },
  { value: 'good', label: 'Good' },
];

function Trend({ latest, previous }: { latest?: number | null; previous?: number | null }) {
  if (latest == null || previous == null) return <span className="tw:text-text-tertiary">First audit</span>;
  const change = latest - previous;
  if (change === 0) return <span className="tw:text-text-secondary">No change</span>;
  return (
    <span className={change > 0 ? 'tw:text-success-fg' : 'tw:text-danger-fg'}>
      {change > 0 ? '+' : ''}
      {change} pts
    </span>
  );
}

/** The 5S overview: every audited room, station and bench with its latest score, worst first (AC9). */
export default function FiveSOverviewPage() {
  const navigate = useNavigate();
  const [targetType, setTargetType] = useState('');
  const [band, setBand] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const canManage = usePermission('five_s_audit.manage');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [starting, setStarting] = useState(false);
  const { data, isFetching, isLoading } = useListFiveSOverviewQuery({
    targetType: (targetType || undefined) as FiveSTargetTypeEnum | undefined,
    band,
    isOverdue: overdueOnly || undefined,
    q,
    page,
    pageSize,
  });
  const filtered = Boolean(targetType || band || q || overdueOnly);

  const columns = useMemo<ColumnsType<FiveSOverviewRowRead>>(
    () => [
      {
        title: 'Target',
        key: 'target',
        render: (_, row) => (
          <div className="tw:flex tw:flex-col">
            <span className="tw:font-medium">{row.target.name}</span>
            <span className="tw:text-xs tw:text-text-tertiary">
              {row.target.type === 'room' ? 'Room' : row.target.type === 'station' ? 'Station' : 'Bench'}
              {row.target_location ? ` · ${row.target_location}` : ''}
            </span>
          </div>
        ),
      },
      {
        title: 'Latest score',
        key: 'score',
        width: 200,
        render: (_, row) =>
          row.latest_audit_id ? (
            <Link to={auditPath(row.latest_audit_id, 'report')}>
              <ScoreCell pct={row.latest_total_pct} band={row.latest_band} />
            </Link>
          ) : (
            <ScoreCell pct={null} />
          ),
      },
      { title: 'Change', key: 'trend', width: 120, render: (_, row) => <Trend latest={row.latest_total_pct} previous={row.previous_total_pct} /> },
      { title: 'Walked', key: 'walked', width: 130, render: (_, row) => formatDate(row.latest_conducted_date) },
      {
        title: 'Due',
        key: 'due',
        width: 130,
        render: (_, row) => {
          const due = row.open_audit_due_date ?? row.next_due_date;
          if (!due) return <span className="tw:text-text-tertiary">Not scheduled</span>;
          return (
            <span className={row.is_audit_overdue ? 'tw:font-semibold tw:text-danger-fg tw:tabular-nums' : 'tw:tabular-nums'}>
              {formatDate(due)}
              {row.is_audit_overdue ? ' (overdue)' : ''}
            </span>
          );
        },
      },
      {
        title: 'Open audit',
        key: 'open',
        width: 180,
        render: (_, row) =>
          row.open_audit_id ? (
            <Link
              to={auditPath(row.open_audit_id, row.open_audit_entry_mode?.value === 'paper' ? 'enter' : 'run')}
              className="tw:inline-flex tw:items-center tw:gap-2"
            >
              <AuditStatusBadge status={row.open_audit_status} fit />
              <span className="tw:text-xs tw:text-text-secondary">{row.open_audit_entry_mode?.label}</span>
            </Link>
          ) : (
            <span className="tw:text-text-tertiary">None</span>
          ),
      },
      {
        title: 'Open fixes',
        key: 'fixes',
        width: 110,
        render: (_, row) => (
          <span className={row.overdue_fix_count ? 'tw:font-semibold tw:text-danger-fg' : 'tw:tabular-nums'}>
            {row.open_fix_count}
            {row.overdue_fix_count ? ` (${row.overdue_fix_count} overdue)` : ''}
          </span>
        ),
      },
      { title: 'Audits', dataIndex: 'audit_count', width: 90 },
    ],
    [],
  );

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <PageHeader
        title="5S audit"
        description="How tidy, clean, labelled and safe each room, station and bench is, and whether it stays that way."
        controls={
          <>
            <Button variant="outline" asChild>
              <Link to="/five-s/fixes">Fixes</Link>
            </Button>
            {canManage && (
              <>
                <Button variant="outline" asChild>
                  <Link to="/five-s/schedules">Schedules</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link to="/five-s/checklists">Checklists</Link>
                </Button>
              </>
            )}
            <Button onClick={() => setStarting(true)}>
              <Plus />
              Start audit
            </Button>
          </>
        }
      />
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <Segmented options={TYPE_OPTIONS} value={targetType} onChange={(value) => { setTargetType(String(value)); setPage(1); }} />
        <Select<string> style={{ width: 160 }} value={band} options={BAND_OPTIONS} onChange={(value) => { setBand(String(value ?? '')); setPage(1); }} />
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
        <Input.Search
          allowClear
          style={{ width: 260 }}
          placeholder="Search name or SKU"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onSearch={(value: string) => { setQ(value); setPage(1); }}
        />
      </div>
      <Table<FiveSOverviewRowRead>
        rowKey={(row) => `${row.target.type}-${row.target.id}`}
        columns={columns}
        dataSource={data?.rows ?? []}
        loading={isFetching && !isLoading}
        scroll={{ x: 900 }}
        onRow={(row) => ({ onDoubleClick: () => row.latest_audit_id && navigate(auditPath(row.latest_audit_id, 'report')) })}
        locale={{
          emptyText: isLoading ? (
            <TableSkeleton rows={6} />
          ) : filtered ? (
            <TableEmpty
              title="No matching targets"
              description="Change or clear the filters to see more."
              action={<Button variant="outline" onClick={() => { setTargetType(''); setBand(''); setOverdueOnly(false); setQ(''); setSearch(''); setPage(1); }}>Clear filters</Button>}
            />
          ) : (
            <TableEmpty
              title="No 5S audits yet"
              description="Start the first audit of a room, station or bench."
              action={<Button onClick={() => setStarting(true)}><Plus />Start audit</Button>}
            />
          ),
        }}
        pagination={{
          current: page,
          pageSize,
          total: data?.count ?? 0,
          showSizeChanger: true,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />
      <StartFiveSAuditModal open={starting} onClose={() => setStarting(false)} />
    </div>
  );
}
