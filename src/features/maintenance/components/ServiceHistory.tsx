import { useState } from 'react';
import { Button, Empty, Tag, Tooltip, Upload } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import type { ColumnsType } from '@/components/ui/controls';
import { FileProtectOutlined, PaperClipOutlined, PlusOutlined, ToolOutlined } from '@/shared/icons';
import { formatDate } from '@/shared/utils/formatDate';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import {
  CALIBRATION_STATUS_LABELS,
  SERVICE_KIND_LABELS,
  SERVICE_RESULT_LABELS,
  type CalibrationStatus,
  type ServiceRecord,
  type ServiceResourceType,
} from '../serviceRecords';
import {
  useAttachServiceCertificateMutation,
  useDownloadServiceCertificateMutation,
  useGetServiceRecordsQuery,
} from '../serviceRecordsApi';
import RecordServiceModal from './RecordServiceModal';

const PAGE_SIZE = 10;

const RESULT_COLORS: Record<string, string> = { pass: 'success', adjusted: 'processing', fail: 'error' };

const CALIBRATION_STATUS_COLORS: Record<CalibrationStatus, string> = {
  not_required: 'default',
  needed: 'warning',
  overdue: 'error',
  due_soon: 'warning',
  ok: 'success',
};

interface ServiceHistoryProps {
  resourceType: ServiceResourceType;
  resourceId: number;
  resourceName?: string;
  canManage: boolean;
  /** Equipment only: the status the equipment payload carries. */
  calibrationStatus?: CalibrationStatus | null;
  /** Equipment only: months between calibrations, used to propose the next due date. */
  calibrationIntervalMonths?: number | null;
}

/** Calibration status as a tag; `needed` and `due_soon` only warn, `overdue` limits lending and bench readiness. */
export function CalibrationStatusTag({ status }: { status: CalibrationStatus | null | undefined }) {
  if (!status || status === 'not_required') return null;
  const hint =
    status === 'overdue'
      ? 'The next calibration date has passed. The unit cannot be lent or picked as ready for a bench.'
      : status === 'needed'
        ? 'No passing calibration on record. Calibrate before work that needs certified measurements.'
        : status === 'due_soon'
          ? 'Calibration is due within 30 days.'
          : undefined;
  return (
    <Tooltip title={hint}>
      <Tag color={CALIBRATION_STATUS_COLORS[status]} icon={<FileProtectOutlined />}>
        {CALIBRATION_STATUS_LABELS[status]}
      </Tag>
    </Tooltip>
  );
}

export function ServiceHistory({
  resourceType, resourceId, resourceName, canManage, calibrationStatus, calibrationIntervalMonths,
}: ServiceHistoryProps) {
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState(false);
  const query = useGetServiceRecordsQuery(
    { resource_type: resourceType, resource_id: resourceId, page, page_size: PAGE_SIZE },
    { skip: !Number.isFinite(resourceId) || resourceId <= 0 },
  );
  const [download] = useDownloadServiceCertificateMutation();
  const [attach, { isLoading: attaching }] = useAttachServiceCertificateMutation();

  const handleDownload = async (record: ServiceRecord) => {
    if (!record.certificateDownloadUrl) return;
    try {
      await download({
        url: record.certificateDownloadUrl,
        filename: `${SERVICE_KIND_LABELS[record.kind]}-${record.performedAt.slice(0, 10)}-${record.id}`,
      }).unwrap();
    } catch (err: unknown) {
      notify.error('Unable to download the certificate', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const handleAttach = async (record: ServiceRecord, file: File) => {
    try {
      await attach({ id: record.id, file }).unwrap();
      notify.success('Certificate attached');
    } catch (err: unknown) {
      notify.error('Unable to attach the certificate', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const columns: ColumnsType<ServiceRecord> = [
    { title: 'Done on', dataIndex: 'performedAt', render: (value: string) => formatDate(value), width: 110 },
    { title: 'Type', dataIndex: 'kind', render: (kind: ServiceRecord['kind']) => SERVICE_KIND_LABELS[kind] },
    {
      title: 'Result',
      dataIndex: 'result',
      render: (result: ServiceRecord['result']) => <Tag color={RESULT_COLORS[result]}>{SERVICE_RESULT_LABELS[result]}</Tag>,
    },
    {
      title: 'Next due',
      dataIndex: 'nextDueAt',
      render: (value: string | null, record) => (
        <span>
          {formatDate(value)}{' '}
          {record.dueState === 'overdue' && <Tag color="error">Overdue</Tag>}
        </span>
      ),
    },
    {
      title: 'Done by',
      key: 'by',
      render: (_, record) => record.vendor || record.performedBy || '—',
    },
    {
      title: 'Certificate',
      key: 'certificate',
      render: (_, record) =>
        record.hasCertificate ? (
          <Button size="small" type="link" icon={<PaperClipOutlined />} onClick={() => void handleDownload(record)}>
            {record.certificateNo || 'Download'}
          </Button>
        ) : canManage ? (
          <Upload
            accept=".pdf,.png,.jpg,.jpeg"
            showUploadList={false}
            beforeUpload={(file) => {
              void handleAttach(record, file);
              return false;
            }}
          >
            <Button size="small" loading={attaching}>
              {record.certificateNo ? `${record.certificateNo} · attach` : 'Attach'}
            </Button>
          </Upload>
        ) : (
          record.certificateNo || '—'
        ),
    },
  ];

  return (
    <section aria-label="Service history" style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ToolOutlined />
          <h3 style={{ margin: 0, fontSize: 'var(--lm-text-md)' }}>Service history</h3>
          <CalibrationStatusTag status={calibrationStatus} />
        </div>
        {canManage && (
          <Button size="small" icon={<PlusOutlined />} onClick={() => setRecording(true)}>
            Record service
          </Button>
        )}
      </div>
      {query.isError ? (
        <InlineAlert
          variant="warning"
          title="Service history could not be loaded"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <Table<ServiceRecord>
          size="small"
          rowKey="id"
          columns={columns}
          dataSource={query.data?.data ?? []}
          loading={query.isFetching}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No service recorded yet" /> }}
          pagination={
            (query.data?.total ?? 0) > PAGE_SIZE
              ? { current: page, pageSize: PAGE_SIZE, total: query.data?.total, onChange: setPage, size: 'small' }
              : false
          }
          expandable={{
            rowExpandable: (record) => Boolean(record.notes),
            expandedRowRender: (record) => <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{record.notes}</p>,
          }}
        />
      )}
      {recording && (
        <RecordServiceModal
          open={recording}
          resourceType={resourceType}
          resourceId={resourceId}
          resourceName={resourceName}
          intervalMonths={calibrationIntervalMonths}
          onClose={() => setRecording(false)}
        />
      )}
    </section>
  );
}

export default ServiceHistory;
