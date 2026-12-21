import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Input, Segmented, Select, Tabs, Tag } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { ExpandTableButton } from '@/components/tables/ExpandTableButton';
import type { ColumnsType, SorterResult } from '@/components/ui/controls';
import { Wrench } from 'lucide-react';
import {
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  FileProtectOutlined,
  HistoryOutlined,
  SearchOutlined,
} from '@/shared/icons';
import { PageHeader } from '@/components/layout/PageHeader';
import { InlineAlert } from '@/shared/notifications';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { formatDate } from '@/shared/utils/formatDate';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { usePermission } from '@/features/auth/hooks/useCan';
import {
  SERVICE_KIND_LABELS,
  SERVICE_RESULT_LABELS,
  daysUntil,
  dueLabel,
  type CalibrationStatus,
  type CalibrationUnit,
  type DueState,
  type ServiceKind,
  type ServiceRecord,
  type ServiceResourceType,
  type ServiceResult,
} from '../serviceRecords';
import {
  useGetCalibrationEquipmentQuery,
  useGetDueServiceRecordsQuery,
  useGetServiceRecordsQuery,
} from '../serviceRecordsApi';
import RecordServiceModal from '../components/RecordServiceModal';
import { calibrationPlanLabel } from '../calibrationPlan';
import { CalibrationStatusTag } from '../components/ServiceHistory';
import { ResourceServiceDrawer, type ServiceResourceTarget } from '../components/ResourceServiceDrawer';
import styles from './MaintenancePage.module.css';

const PAGE_SIZE = 25;
const WINDOWS = [30, 90, 365] as const;
const SEARCH_DEBOUNCE_MS = 400;

type TabKey = 'overdue' | 'due_soon' | 'calibration' | 'history';
const TAB_KEYS: readonly TabKey[] = ['overdue', 'due_soon', 'calibration', 'history'];

/** Calibration list views; each maps to the equipment `calibration_status` values it shows. */
type CalibrationView = 'attention' | 'overdue' | 'needed' | 'due_soon' | 'ok' | 'all';
const CALIBRATION_VIEWS: { value: CalibrationView; label: string; statuses: CalibrationStatus[] }[] = [
  { value: 'attention', label: 'Needs attention', statuses: ['overdue', 'needed', 'due_soon'] },
  { value: 'overdue', label: 'Overdue', statuses: ['overdue'] },
  { value: 'needed', label: 'Never calibrated or failed', statuses: ['needed'] },
  { value: 'due_soon', label: 'Due in 30 days', statuses: ['due_soon'] },
  { value: 'ok', label: 'Calibrated', statuses: ['ok'] },
  { value: 'all', label: 'All', statuses: ['overdue', 'needed', 'due_soon', 'ok'] },
];

const RESOURCE_TYPE_LABELS: Record<ServiceResourceType, string> = {
  equipment: 'Equipment',
  room: 'Room',
  station: 'Station',
  bench: 'Bench',
};
const RESOURCE_TYPE_OPTIONS = Object.entries(RESOURCE_TYPE_LABELS).map(([value, label]) => ({ value, label }));
const KIND_OPTIONS = Object.entries(SERVICE_KIND_LABELS).map(([value, label]) => ({ value, label }));
const RESULT_OPTIONS = Object.entries(SERVICE_RESULT_LABELS).map(([value, label]) => ({ value, label }));
const RESULT_COLORS: Record<string, string> = { pass: 'success', adjusted: 'processing', fail: 'error' };

interface RecordTarget {
  resourceType: ServiceResourceType;
  resourceId: number;
  resourceName: string;
  kind: ServiceKind;
  /** Equipment calibration interval, to propose the next due date. */
  intervalMonths?: number | null;
}

// Shared cells ------------------------------------------------------------------------------------

function ResourceCell({ name, subLine, onOpen }: { name: string; subLine?: ReactNode; onOpen: () => void }) {
  return (
    <span className={styles.resourceCell}>
      <button type="button" className={styles.resourceLink} onClick={onOpen} title="Show service history">
        {name}
      </button>
      {subLine && <span className={styles.subLine}>{subLine}</span>}
    </span>
  );
}

function DueDateCell({ value, emptyText = 'No date set' }: { value: string | null; emptyText?: string }) {
  if (!value) return <span className={styles.muted}>{emptyText}</span>;
  const days = daysUntil(value);
  const label = dueLabel(days);
  return (
    <span className={styles.dateCell}>
      <span>{formatDate(value)}</span>
      {label && days !== null && days <= 30 && <span className={days < 0 ? styles.late : styles.soon}>{label}</span>}
      {label && days !== null && days > 30 && <span className={styles.subLine}>{label}</span>}
    </span>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <Input
      allowClear
      className={styles.search}
      prefix={<SearchOutlined />}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={placeholder}
    />
  );
}

function SummaryTile({
  icon,
  label,
  value,
  hint,
  tone,
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: number | undefined;
  hint: string;
  tone?: 'danger' | 'warning';
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.tile}
      data-tone={value ? tone : undefined}
      data-active={active ? 'true' : undefined}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className={styles.tileLabel}>
        {icon}
        {label}
      </span>
      <span className={styles.tileValue}>{value ?? '–'}</span>
      <span className={styles.tileHint}>{hint}</span>
    </button>
  );
}

function emptyState(filtered: boolean, clear: () => void, title: string, description: string) {
  return filtered ? (
    <TableEmpty
      title="No matching items"
      description="Nothing matches the search and filters."
      action={<Button onClick={clear}>Clear filters</Button>}
    />
  ) : (
    <TableEmpty title={title} description={description} />
  );
}

// Overdue and coming up ---------------------------------------------------------------------------

function DuePanel({
  dueState,
  canManage,
  onRecord,
  onOpen,
}: {
  dueState: DueState;
  canManage: boolean;
  onRecord: (target: RecordTarget) => void;
  onOpen: (target: ServiceResourceTarget) => void;
}) {
  const [withinDays, setWithinDays] = useState<number>(30);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<ServiceKind | undefined>();
  const [resourceType, setResourceType] = useState<ServiceResourceType | undefined>();
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(search, SEARCH_DEBOUNCE_MS).trim() || undefined;
  const query = useGetDueServiceRecordsQuery({
    due_state: dueState,
    within_days: dueState === 'due_soon' ? withinDays : undefined,
    kind,
    resource_type: resourceType,
    q,
    page,
    page_size: PAGE_SIZE,
  });
  const filtered = Boolean(search || kind || resourceType);
  const clear = () => {
    setSearch('');
    setKind(undefined);
    setResourceType(undefined);
    setPage(1);
  };

  const columns: ColumnsType<ServiceRecord> = [
    {
      title: 'Resource',
      key: 'resource',
      render: (_, record) => (
        <ResourceCell
          name={record.resource.name}
          subLine={RESOURCE_TYPE_LABELS[record.resource.type]}
          onOpen={() => onOpen({ type: record.resource.type, id: record.resource.id, name: record.resource.name })}
        />
      ),
    },
    { title: 'Work', dataIndex: 'kind', width: 140, render: (value: ServiceKind) => SERVICE_KIND_LABELS[value] },
    {
      title: 'Due',
      dataIndex: 'nextDueAt',
      width: 160,
      render: (value: string | null) => <DueDateCell value={value} />,
    },
    {
      title: 'Last done',
      key: 'last',
      width: 190,
      render: (_, record) => (
        <span className={styles.dateCell}>
          <span>{formatDate(record.performedAt)}</span>
          <span className={styles.subLine}>
            {SERVICE_RESULT_LABELS[record.result]}
            {record.vendor || record.performedBy ? ` · ${record.vendor || record.performedBy}` : ''}
          </span>
        </span>
      ),
    },
    ...(canManage
      ? [
          {
            title: 'Actions',
            key: 'action',
            align: 'right' as const,
            width: 150,
            render: (_: unknown, record: ServiceRecord) => (
              <Button
                size="small"
                onClick={() =>
                  onRecord({
                    resourceType: record.resource.type,
                    resourceId: record.resource.id,
                    resourceName: record.resource.name,
                    kind: record.kind,
                  })
                }
              >
                Record {SERVICE_KIND_LABELS[record.kind].toLowerCase()}
              </Button>
            ),
          },
        ]
      : []),
  ];

  const rows = query.data?.data ?? [];
  const firstLoad = query.isLoading && rows.length === 0;
  return (
    <div className={styles.panel}>
      <p className={styles.panelIntro}>
        {dueState === 'overdue'
          ? 'Work whose next due date has passed, for resources in service. Overdue calibration stops equipment from being lent or set up on a bench; the other kinds are reminders. Recording the work removes it from this list.'
          : 'Work that falls due in the chosen period, soonest first, so it can be booked with the vendor or planned in-house.'}
      </p>
      <div className={styles.toolbar}>
        <SearchBox
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search name or SKU"
        />
        <Select
          allowClear
          className={styles.filter}
          placeholder="All kinds of work"
          options={KIND_OPTIONS}
          value={kind}
          onChange={(value) => {
            setKind(value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          className={styles.filter}
          placeholder="All resource types"
          options={RESOURCE_TYPE_OPTIONS}
          value={resourceType}
          onChange={(value) => {
            setResourceType(value);
            setPage(1);
          }}
        />
        {dueState === 'due_soon' && (
          <Segmented
            className={styles.toolbarEnd}
            value={withinDays}
            onChange={(value) => {
              setWithinDays(Number(value));
              setPage(1);
            }}
            options={WINDOWS.map((days) => ({ value: days, label: days === 365 ? 'Next year' : `Next ${days} days` }))}
          />
        )}
        <ExpandTableButton<ServiceRecord>
          title={dueState === 'overdue' ? 'Overdue work' : 'Work due soon'}
          columns={columns}
          rows={rows}
          rowKey={(record) => record.id}
          loading={query.isFetching}
          pagination={{ page, pageSize: PAGE_SIZE, total: query.data?.total ?? 0, pageSizeOptions: [PAGE_SIZE], onChange: (nextPage) => setPage(nextPage) }}
          search={{ value: search, onChange: (value) => { setSearch(value); setPage(1); }, placeholder: 'Search name or SKU' }}
          itemLabel="item"
          itemPlural="items"
        />
      </div>
      {query.isError ? (
        <InlineAlert variant="warning" title="The list could not be loaded" onRetry={() => void query.refetch()} />
      ) : (
        <Table<ServiceRecord>
          size="middle"
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={!firstLoad && query.isFetching}
          locale={{
            emptyText: firstLoad ? (
              <TableSkeleton rows={6} columns={columns.length} />
            ) : (
              emptyState(
                filtered,
                clear,
                dueState === 'overdue' ? 'Nothing is overdue' : 'Nothing is due in this period',
                dueState === 'overdue'
                  ? 'All scheduled work with a due date is up to date.'
                  : 'Try a longer period, or set next due dates when you record work.',
              )
            ),
          }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: query.data?.total ?? 0,
            onChange: setPage,
            hideOnSinglePage: true,
            showSizeChanger: false,
          }}
        />
      )}
    </div>
  );
}

// Equipment calibration ----------------------------------------------------------------------------

const ORDERING_FIELDS: Record<string, string> = {
  name: 'name',
  lastCalibratedAt: 'last_calibrated_at',
  nextDueAt: 'next_calibration_due_at',
};

function CalibrationPanel({
  view,
  onViewChange,
  canManage,
  onRecord,
  onOpen,
}: {
  view: CalibrationView;
  onViewChange: (view: CalibrationView) => void;
  canManage: boolean;
  onRecord: (target: RecordTarget) => void;
  onOpen: (target: ServiceResourceTarget) => void;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [ordering, setOrdering] = useState('next_calibration_due_at');
  const q = useDebouncedValue(search, SEARCH_DEBOUNCE_MS).trim() || undefined;
  const statuses = CALIBRATION_VIEWS.find((item) => item.value === view)?.statuses ?? [];
  const query = useGetCalibrationEquipmentQuery({ statuses, q, ordering, page, page_size: PAGE_SIZE });
  const sortOrder = (field: string) =>
    ordering === ORDERING_FIELDS[field] ? 'ascend' : ordering === `-${ORDERING_FIELDS[field]}` ? 'descend' : null;

  const columns: ColumnsType<CalibrationUnit> = [
    {
      title: 'Equipment',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      sortOrder: sortOrder('name'),
      render: (_, unit) => (
        <ResourceCell
          name={unit.name || unit.sku}
          subLine={unit.sku}
          onOpen={() => onOpen({ type: 'equipment', id: unit.id, name: unit.name || unit.sku, sku: unit.sku })}
        />
      ),
    },
    { title: 'Category', key: 'category', width: 150, render: (_, unit) => unit.category?.name ?? '–' },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 190,
      render: (status: CalibrationStatus | null) => <CalibrationStatusTag status={status} />,
    },
    {
      title: 'Plan',
      dataIndex: 'intervalMonths',
      key: 'intervalMonths',
      width: 140,
      render: (months: number | null) => calibrationPlanLabel(true, months),
    },
    {
      title: 'Last calibration',
      dataIndex: 'lastCalibratedAt',
      key: 'lastCalibratedAt',
      width: 170,
      sorter: true,
      sortOrder: sortOrder('lastCalibratedAt'),
      render: (value: string | null, unit) =>
        value ? (
          <span className={styles.dateCell}>
            <span>{formatDate(value)}</span>
            {unit.status === 'needed' && <span className={styles.late}>Failed</span>}
          </span>
        ) : (
          <span className={styles.muted}>Never recorded</span>
        ),
    },
    {
      title: 'Next calibration due',
      dataIndex: 'nextDueAt',
      key: 'nextDueAt',
      width: 190,
      sorter: true,
      sortOrder: sortOrder('nextDueAt'),
      render: (value: string | null, unit) => (
        <DueDateCell value={value} emptyText={unit.lastCalibratedAt ? 'No date set' : 'Calibrate first'} />
      ),
    },
    ...(canManage
      ? [
          {
            title: 'Actions',
            key: 'action',
            align: 'right' as const,
            width: 170,
            render: (_: unknown, unit: CalibrationUnit) => (
              <Button
                size="small"
                onClick={() =>
                  onRecord({
                    resourceType: 'equipment',
                    resourceId: unit.id,
                    resourceName: unit.name || unit.sku,
                    kind: 'calibration',
                    intervalMonths: unit.intervalMonths,
                  })
                }
              >
                Record calibration
              </Button>
            ),
          },
        ]
      : []),
  ];

  const rows = query.data?.data ?? [];
  const firstLoad = query.isLoading && rows.length === 0;
  return (
    <div className={styles.panel}>
      <p className={styles.panelIntro}>
        Every unit marked &ldquo;Calibration required&rdquo;, with its last calibration and when the next one is due.
        Overdue units cannot be lent or set up on a bench until a calibration is recorded. Units that were never
        calibrated, or failed their last calibration, only warn.
      </p>
      <div className={styles.toolbar}>
        <SearchBox
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search name, SKU or serial"
        />
        <Segmented
          value={view}
          onChange={(value) => {
            onViewChange(value as CalibrationView);
            setPage(1);
          }}
          options={CALIBRATION_VIEWS.map(({ value, label }) => ({ value, label }))}
        />
        <ExpandTableButton<CalibrationUnit>
          title="Equipment calibration"
          columns={columns}
          rows={rows}
          rowKey={(record) => record.id}
          loading={query.isFetching}
          pagination={{ page, pageSize: PAGE_SIZE, total: query.data?.total ?? 0, pageSizeOptions: [PAGE_SIZE], onChange: (nextPage) => setPage(nextPage) }}
          search={{ value: search, onChange: (value) => { setSearch(value); setPage(1); }, placeholder: 'Search name, SKU or serial' }}
          itemLabel="unit"
          itemPlural="units"
        />
      </div>
      {query.isError ? (
        <InlineAlert variant="warning" title="Equipment could not be loaded" onRetry={() => void query.refetch()} />
      ) : (
        <Table<CalibrationUnit>
          size="middle"
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={!firstLoad && query.isFetching}
          onChange={(_pagination, _filters, sorter) => {
            const sort = (Array.isArray(sorter) ? sorter[0] : sorter) as SorterResult<CalibrationUnit> | undefined;
            const field = ORDERING_FIELDS[String(sort?.columnKey ?? '')];
            setOrdering(field && sort?.order ? `${sort.order === 'descend' ? '-' : ''}${field}` : 'next_calibration_due_at');
          }}
          locale={{
            emptyText: firstLoad ? (
              <TableSkeleton rows={6} columns={columns.length} />
            ) : (
              emptyState(
                Boolean(search),
                () => setSearch(''),
                view === 'attention' ? 'No equipment needs calibrating' : 'No equipment in this view',
                'Turn on “Calibration required” when editing a unit to track it here.',
              )
            ),
          }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: query.data?.total ?? 0,
            onChange: setPage,
            hideOnSinglePage: true,
            showSizeChanger: false,
          }}
        />
      )}
    </div>
  );
}

// History ----------------------------------------------------------------------------------------

function HistoryPanel({ onOpen }: { onOpen: (target: ServiceResourceTarget) => void }) {
  const [kind, setKind] = useState<ServiceKind | undefined>();
  const [resourceType, setResourceType] = useState<ServiceResourceType | undefined>();
  const [result, setResult] = useState<ServiceResult | undefined>();
  const [page, setPage] = useState(1);
  const query = useGetServiceRecordsQuery({ kind, resource_type: resourceType, result, page, page_size: PAGE_SIZE });
  const filtered = Boolean(kind || resourceType || result);

  const columns: ColumnsType<ServiceRecord> = [
    { title: 'Done on', dataIndex: 'performedAt', width: 130, render: (value: string) => formatDate(value) },
    {
      title: 'Resource',
      key: 'resource',
      render: (_, record) => (
        <ResourceCell
          name={record.resource.name}
          subLine={RESOURCE_TYPE_LABELS[record.resource.type]}
          onOpen={() => onOpen({ type: record.resource.type, id: record.resource.id, name: record.resource.name })}
        />
      ),
    },
    { title: 'Work', dataIndex: 'kind', width: 130, render: (value: ServiceKind) => SERVICE_KIND_LABELS[value] },
    {
      title: 'Result',
      dataIndex: 'result',
      width: 120,
      render: (value: ServiceResult) => <Tag color={RESULT_COLORS[value]}>{SERVICE_RESULT_LABELS[value]}</Tag>,
    },
    { title: 'Next due', dataIndex: 'nextDueAt', width: 130, render: (value: string | null) => formatDate(value) },
    { title: 'Done by', key: 'by', render: (_, record) => record.vendor || record.performedBy || '–' },
    {
      title: 'Certificate',
      key: 'certificate',
      width: 130,
      render: (_, record) => (record.hasCertificate ? 'Attached' : record.certificateNo || '–'),
    },
  ];

  const rows = query.data?.data ?? [];
  const firstLoad = query.isLoading && rows.length === 0;
  return (
    <div className={styles.panel}>
      <p className={styles.panelIntro}>
        Everything recorded, newest first. Open a resource to download certificates or attach a missing one.
      </p>
      <div className={styles.toolbar}>
        <Select allowClear className={styles.filter} placeholder="All kinds of work" options={KIND_OPTIONS} value={kind} onChange={(v) => { setKind(v); setPage(1); }} />
        <Select allowClear className={styles.filter} placeholder="All resource types" options={RESOURCE_TYPE_OPTIONS} value={resourceType} onChange={(v) => { setResourceType(v); setPage(1); }} />
        <Select allowClear className={styles.filter} placeholder="Any result" options={RESULT_OPTIONS} value={result} onChange={(v) => { setResult(v); setPage(1); }} />
        <ExpandTableButton<ServiceRecord>
          title="Service history"
          columns={columns}
          rows={rows}
          rowKey={(record) => record.id}
          loading={query.isFetching}
          pagination={{ page, pageSize: PAGE_SIZE, total: query.data?.total ?? 0, pageSizeOptions: [PAGE_SIZE], onChange: (nextPage) => setPage(nextPage) }}
          itemLabel="record"
          itemPlural="records"
        />
      </div>
      {query.isError ? (
        <InlineAlert variant="warning" title="The history could not be loaded" onRetry={() => void query.refetch()} />
      ) : (
        <Table<ServiceRecord>
          size="middle"
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={!firstLoad && query.isFetching}
          expandable={{
            rowExpandable: (record) => Boolean(record.notes),
            expandedRowRender: (record) => <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{record.notes}</p>,
          }}
          locale={{
            emptyText: firstLoad ? (
              <TableSkeleton rows={6} columns={columns.length} />
            ) : (
              emptyState(
                filtered,
                () => {
                  setKind(undefined);
                  setResourceType(undefined);
                  setResult(undefined);
                },
                'No service recorded yet',
                'Recorded calibrations, inspections, maintenance and safety tests appear here.',
              )
            ),
          }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: query.data?.total ?? 0,
            onChange: setPage,
            hideOnSinglePage: true,
            showSizeChanger: false,
          }}
        />
      )}
    </div>
  );
}

// Page -------------------------------------------------------------------------------------------

export default function MaintenancePage() {
  const canManage = usePermission('lab_operations.manage');
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab') as TabKey | null;
  const tab: TabKey = tabParam && TAB_KEYS.includes(tabParam) ? tabParam : 'overdue';
  const [calibrationView, setCalibrationView] = useState<CalibrationView>('attention');
  const [target, setTarget] = useState<RecordTarget | null>(null);
  const [opened, setOpened] = useState<ServiceResourceTarget | null>(null);

  // Counts only: one row each.
  const overdue = useGetDueServiceRecordsQuery({ due_state: 'overdue', page_size: 1 });
  const dueSoon = useGetDueServiceRecordsQuery({ due_state: 'due_soon', within_days: 30, page_size: 1 });
  const calibrationOverdue = useGetCalibrationEquipmentQuery({ statuses: ['overdue'], page_size: 1 });
  const calibrationNeeded = useGetCalibrationEquipmentQuery({ statuses: ['needed'], page_size: 1 });
  const calibrationAttention = useGetCalibrationEquipmentQuery({ statuses: ['overdue', 'needed', 'due_soon'], page_size: 1 });

  const setTab = (next: TabKey) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set('tab', next);
    setParams(nextParams, { replace: true });
  };
  const openCalibration = (view: CalibrationView) => {
    setCalibrationView(view);
    setTab('calibration');
  };

  const tabLabel = (icon: ReactNode, text: string, count?: number) => (
    <span className="lm-tab-label">
      {icon}
      {text}
      {count ? ` (${count})` : ''}
    </span>
  );

  const items = useMemo(
    () => [
      {
        key: 'overdue',
        label: tabLabel(<ExclamationCircleOutlined />, 'Overdue', overdue.data?.total),
        children: <DuePanel dueState="overdue" canManage={canManage} onRecord={setTarget} onOpen={setOpened} />,
      },
      {
        key: 'due_soon',
        label: tabLabel(<ClockCircleOutlined />, 'Coming up'),
        children: <DuePanel dueState="due_soon" canManage={canManage} onRecord={setTarget} onOpen={setOpened} />,
      },
      {
        key: 'calibration',
        label: tabLabel(<FileProtectOutlined />, 'Equipment calibration', calibrationAttention.data?.total),
        children: (
          <CalibrationPanel
            view={calibrationView}
            onViewChange={setCalibrationView}
            canManage={canManage}
            onRecord={setTarget}
            onOpen={setOpened}
          />
        ),
      },
      {
        key: 'history',
        label: tabLabel(<HistoryOutlined />, 'History'),
        children: <HistoryPanel onOpen={setOpened} />,
      },
    ],
    [calibrationAttention.data?.total, calibrationView, canManage, overdue.data?.total],
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Maintenance"
        icon={<Wrench size={20} />}
        description="Calibrations, inspections, maintenance and safety tests of rooms, stations, benches and equipment: what is late, what is coming up, and what has been done."
      />
      <div className={styles.tiles}>
        <SummaryTile
          icon={<ExclamationCircleOutlined />}
          label="Overdue work"
          value={overdue.data?.total}
          hint="Past the next due date"
          tone="danger"
          active={tab === 'overdue'}
          onClick={() => setTab('overdue')}
        />
        <SummaryTile
          icon={<ClockCircleOutlined />}
          label="Due in 30 days"
          value={dueSoon.data?.total}
          hint="Plan with the vendor or in-house"
          tone="warning"
          active={tab === 'due_soon'}
          onClick={() => setTab('due_soon')}
        />
        <SummaryTile
          icon={<FileProtectOutlined />}
          label="Calibration overdue"
          value={calibrationOverdue.data?.total}
          hint="Cannot be lent until calibrated"
          tone="danger"
          active={tab === 'calibration' && calibrationView === 'overdue'}
          onClick={() => openCalibration('overdue')}
        />
        <SummaryTile
          icon={<FileProtectOutlined />}
          label="Never calibrated or failed"
          value={calibrationNeeded.data?.total}
          hint="Calibration required, none passing on record"
          tone="warning"
          active={tab === 'calibration' && calibrationView === 'needed'}
          onClick={() => openCalibration('needed')}
        />
      </div>
      <Tabs activeKey={tab} onChange={(key) => setTab(key as TabKey)} items={items} />
      {target && (
        <RecordServiceModal
          open
          resourceType={target.resourceType}
          resourceId={target.resourceId}
          resourceName={target.resourceName}
          defaultKind={target.kind}
          intervalMonths={target.intervalMonths}
          onClose={() => setTarget(null)}
        />
      )}
      <ResourceServiceDrawer target={opened} canManage={canManage} onClose={() => setOpened(null)} />
    </div>
  );
}
