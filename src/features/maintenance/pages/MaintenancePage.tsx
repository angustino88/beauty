import { useState } from 'react';
import { Button, Empty, Segmented, Table, Tabs, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Wrench } from 'lucide-react';
import dayjs from 'dayjs';
import { PageHeader } from '@/components/layout/PageHeader';
import { InlineAlert } from '@/shared/notifications';
import { usePermission } from '@/features/auth/hooks/useCan';
import {
  SERVICE_KIND_LABELS,
  type CalibrationNeededUnit,
  type DueState,
  type ServiceKind,
  type ServiceRecord,
  type ServiceResourceType,
} from '../serviceRecords';
import { useGetCalibrationNeededEquipmentQuery, useGetDueServiceRecordsQuery } from '../serviceRecordsApi';
import RecordServiceModal from '../components/RecordServiceModal';

const PAGE_SIZE = 25;
const WINDOWS = [30, 90, 365] as const;

const formatDate = (value: string | null) => (value ? dayjs(value).format('YYYY-MM-DD') : '—');

interface RecordTarget {
  resourceType: ServiceResourceType;
  resourceId: number;
  resourceName: string;
  kind: ServiceKind;
}

function DueTable({
  dueState,
  withinDays,
  canManage,
  onRecord,
}: {
  dueState: DueState;
  withinDays: number;
  canManage: boolean;
  onRecord: (target: RecordTarget) => void;
}) {
  const [page, setPage] = useState(1);
  const query = useGetDueServiceRecordsQuery({ due_state: dueState, within_days: withinDays, page, page_size: PAGE_SIZE });

  const columns: ColumnsType<ServiceRecord> = [
    {
      title: 'Resource',
      key: 'resource',
      render: (_, record) => (
        <span>
          {record.resource.name} <Tag>{record.resource.type}</Tag>
        </span>
      ),
    },
    { title: 'Work', dataIndex: 'kind', render: (kind: ServiceKind) => SERVICE_KIND_LABELS[kind] },
    {
      title: 'Due',
      dataIndex: 'nextDueAt',
      render: (value: string | null) => {
        const days = value ? dayjs(value).startOf('day').diff(dayjs().startOf('day'), 'day') : null;
        return (
          <span>
            {formatDate(value)}{' '}
            {days !== null && (
              <Tag color={days < 0 ? 'error' : 'warning'}>
                {days < 0 ? `${-days} days late` : days === 0 ? 'today' : `in ${days} days`}
              </Tag>
            )}
          </span>
        );
      },
    },
    { title: 'Last done', dataIndex: 'performedAt', render: (value: string) => formatDate(value) },
    { title: 'Done by', key: 'by', render: (_, record) => record.vendor || record.performedBy || '—' },
    ...(canManage
      ? [
          {
            title: '',
            key: 'action',
            align: 'right' as const,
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
                Record done
              </Button>
            ),
          },
        ]
      : []),
  ];

  if (query.isError) {
    return <InlineAlert variant="warning" title="The due list could not be loaded" onRetry={() => void query.refetch()} />;
  }
  return (
    <Table<ServiceRecord>
      size="small"
      rowKey="id"
      columns={columns}
      dataSource={query.data?.data ?? []}
      loading={query.isFetching}
      locale={{
        emptyText: (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={dueState === 'overdue' ? 'Nothing is overdue' : 'Nothing is due in this period'}
          />
        ),
      }}
      pagination={{ current: page, pageSize: PAGE_SIZE, total: query.data?.total ?? 0, onChange: setPage, hideOnSinglePage: true }}
    />
  );
}

function CalibrationNeededTable({ canManage, onRecord }: { canManage: boolean; onRecord: (target: RecordTarget) => void }) {
  const [page, setPage] = useState(1);
  const query = useGetCalibrationNeededEquipmentQuery({ page, page_size: PAGE_SIZE });

  const columns: ColumnsType<CalibrationNeededUnit> = [
    { title: 'Equipment', dataIndex: 'name' },
    { title: 'SKU', dataIndex: 'sku' },
    { title: 'Category', dataIndex: 'category' },
    {
      title: 'Last calibration',
      dataIndex: 'lastCalibratedAt',
      render: (value: string | null) => (value ? `${formatDate(value)} (failed)` : 'Never recorded'),
    },
    ...(canManage
      ? [
          {
            title: '',
            key: 'action',
            align: 'right' as const,
            render: (_: unknown, unit: CalibrationNeededUnit) => (
              <Button
                size="small"
                onClick={() =>
                  onRecord({ resourceType: 'equipment', resourceId: unit.id, resourceName: unit.name, kind: 'calibration' })
                }
              >
                Record calibration
              </Button>
            ),
          },
        ]
      : []),
  ];

  if (query.isError) {
    return <InlineAlert variant="warning" title="Equipment could not be loaded" onRetry={() => void query.refetch()} />;
  }
  return (
    <Table<CalibrationNeededUnit>
      size="small"
      rowKey="id"
      columns={columns}
      dataSource={query.data?.data ?? []}
      loading={query.isFetching}
      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No equipment is waiting for calibration" /> }}
      pagination={{ current: page, pageSize: PAGE_SIZE, total: query.data?.total ?? 0, onChange: setPage, hideOnSinglePage: true }}
    />
  );
}

export default function MaintenancePage() {
  const canManage = usePermission('lab_operations.manage');
  const [withinDays, setWithinDays] = useState<number>(30);
  const [target, setTarget] = useState<RecordTarget | null>(null);

  return (
    <div>
      <PageHeader
        title="Maintenance"
        icon={<Wrench size={18} />}
        description="Calibrations, inspections and maintenance that are overdue or coming up. Overdue calibration limits lending; the rest are reminders."
      />
      <Tabs
        defaultActiveKey="overdue"
        items={[
          {
            key: 'overdue',
            label: 'Overdue',
            children: <DueTable dueState="overdue" withinDays={withinDays} canManage={canManage} onRecord={setTarget} />,
          },
          {
            key: 'due_soon',
            label: 'Coming up',
            children: (
              <>
                <Segmented
                  style={{ marginBottom: 12 }}
                  value={withinDays}
                  onChange={(value) => setWithinDays(Number(value))}
                  options={WINDOWS.map((days) => ({ value: days, label: `Next ${days} days` }))}
                />
                <DueTable dueState="due_soon" withinDays={withinDays} canManage={canManage} onRecord={setTarget} />
              </>
            ),
          },
          {
            key: 'calibration_needed',
            label: 'Calibration needed',
            children: <CalibrationNeededTable canManage={canManage} onRecord={setTarget} />,
          },
        ]}
      />
      {target && (
        <RecordServiceModal
          open
          resourceType={target.resourceType}
          resourceId={target.resourceId}
          resourceName={target.resourceName}
          defaultKind={target.kind}
          onClose={() => setTarget(null)}
        />
      )}
    </div>
  );
}
