import { useState } from 'react';
import { Button, DatePicker, Form, Input, Select, Space, Upload } from '@/components/ui/controls';
import type { UploadFile } from '@/components/ui/controls';
import { UploadOutlined } from '@/shared/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { FormDialog } from '@/components/ui/form-dialog';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import {
  SERVICE_KIND_LABELS,
  SERVICE_RESULT_LABELS,
  type ServiceKind,
  type ServiceResourceType,
  type ServiceResult,
} from '../serviceRecords';
import { useAttachServiceCertificateMutation, useRecordServiceMutation } from '../serviceRecordsApi';
import { initialNextDue, intervalLabel, nextDueAfterChange, proposedNextDue, validInterval } from '../calibrationPlan';

const MAX_CERTIFICATE_MB = 10;
const CERTIFICATE_ACCEPT = '.pdf,.png,.jpg,.jpeg';

interface RecordServiceModalProps {
  open: boolean;
  resourceType: ServiceResourceType;
  resourceId: number;
  resourceName?: string;
  defaultKind?: ServiceKind;
  /** Overrides for when the form is opened as a follow-up step (e.g. after turning on calibration). */
  title?: string;
  description?: string;
  cancelLabel?: string;
  /** Equipment calibration interval: a calibration's next due date starts as the service date plus it. */
  intervalMonths?: number | null;
  onClose: () => void;
}

interface FormValues {
  kind: ServiceKind;
  performed_at: Dayjs;
  result: ServiceResult;
  next_due_at?: Dayjs | null;
  vendor?: string;
  certificate_no?: string;
  notes?: string;
}

interface ApiErrorShape {
  data?: { error?: { code?: string; details?: { field?: string | null; message?: string }[] } };
}

const FORM_FIELDS = new Set(['kind', 'performed_at', 'result', 'next_due_at', 'vendor', 'certificate_no', 'notes']);

/** When it is due again, relative to the service date; "no fixed date" suits equipment calibrated only when needed. */
const DUE_PRESETS: { label: string; months: number | null }[] = [
  { label: 'No fixed date', months: null },
  { label: '+1 year', months: 12 },
  { label: '+2 years', months: 24 },
  { label: '+3 years', months: 36 },
];

function nextDueFor(performedAt: Dayjs | undefined, months: number | null): Dayjs | null {
  const next = proposedNextDue((performedAt ?? dayjs()).toDate(), months);
  return next ? dayjs(next) : null;
}

export function RecordServiceModal({
  open,
  resourceType,
  resourceId,
  resourceName,
  defaultKind = 'calibration',
  title,
  description,
  cancelLabel,
  intervalMonths,
  onClose,
}: RecordServiceModalProps) {
  const [form] = Form.useForm<FormValues>();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const interval = validInterval(intervalMonths);
  // The plan proposes the date until the person picks one; then their date wins.
  const [dueTouched, setDueTouched] = useState(false);
  const [initialPerformedAt] = useState(() => dayjs());
  const presets = interval !== null && !DUE_PRESETS.some((preset) => preset.months === interval)
    ? [{ label: `Plan: ${intervalLabel(interval).toLowerCase()}`, months: interval }, ...DUE_PRESETS]
    : DUE_PRESETS;
  const [recordService, { isLoading: saving }] = useRecordServiceMutation();
  const [attachCertificate, { isLoading: uploading }] = useAttachServiceCertificateMutation();

  const close = () => {
    form.resetFields();
    setFiles([]);
    setDueTouched(false);
    onClose();
  };

  const applyDuePreset = (months: number | null) => {
    const performedAt = form.getFieldValue('performed_at') as Dayjs | undefined;
    setDueTouched(true);
    form.setFieldValue('next_due_at', nextDueFor(performedAt, months));
  };

  const followPlan = (changed: Partial<FormValues>, all: FormValues) => {
    const decision = nextDueAfterChange({
      changed: Object.keys(changed),
      touched: dueTouched,
      kind: all.kind,
      performedAt: all.performed_at?.toDate(),
      months: interval,
    });
    if (decision.action === 'touch') setDueTouched(true);
    if (decision.action === 'set') form.setFieldValue('next_due_at', decision.value ? dayjs(decision.value) : null);
  };

  const handleSubmit = async (values: FormValues) => {
    let created;
    try {
      created = await recordService({
        resource_type: resourceType,
        resource_id: resourceId,
        kind: values.kind,
        performed_at: values.performed_at.toISOString(),
        result: values.result,
        next_due_at: values.next_due_at ? values.next_due_at.toISOString() : null,
        vendor: values.vendor?.trim() ?? '',
        certificate_no: values.certificate_no?.trim() ?? '',
        notes: values.notes?.trim() ?? '',
      }).unwrap();
    } catch (err: unknown) {
      const error = (err as ApiErrorShape).data?.error;
      if (error?.code === 'service_record_exists') {
        notify.warning('Already recorded', {
          description: 'This service is already recorded for this resource at this time.',
        });
        return;
      }
      const fieldErrors = (error?.details ?? []).filter((d) => d.field && FORM_FIELDS.has(d.field));
      if (fieldErrors.length > 0) {
        form.setFields(
          fieldErrors.map((d) => ({ name: d.field as keyof FormValues, errors: [d.message ?? 'Invalid value.'] })),
        );
        return;
      }
      notify.error('Unable to record the service', {
        description: getApiErrorMessage(err, 'Please review the form and try again.'),
      });
      return;
    }

    const file = files[0]?.originFileObj;
    if (file) {
      try {
        await attachCertificate({ id: created.id, file }).unwrap();
      } catch (err: unknown) {
        notify.warning('Service recorded, certificate not attached', {
          description: getApiErrorMessage(err, 'Attach the certificate again from the service history.'),
        });
        close();
        return;
      }
    }
    notify.success(`${SERVICE_KIND_LABELS[values.kind]} recorded`);
    close();
  };

  return (
    <FormDialog
      open={open}
      title={title ?? `Record service · ${resourceName || `${resourceType} #${resourceId}`}`}
      description={
        description ??
        'Calibration, inspection, maintenance or safety test. Leave the next due date empty for equipment calibrated only when needed.'
      }
      cancelLabel={cancelLabel}
      submitLabel="Record service"
      busy={saving || uploading}
      onSubmit={() => form.submit()}
      onCancel={close}
    >
      <Form<FormValues>
        form={form}
        layout="vertical"
        initialValues={{
          kind: defaultKind,
          performed_at: initialPerformedAt,
          result: 'pass',
          next_due_at: (() => {
            const proposed = initialNextDue(defaultKind, initialPerformedAt.toDate(), interval);
            return proposed ? dayjs(proposed) : null;
          })(),
        }}
        onValuesChange={followPlan}
        onFinish={handleSubmit}
      >
        <Form.Item name="kind" label="Type of work" rules={[{ required: true }]}>
          <Select
            options={Object.entries(SERVICE_KIND_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </Form.Item>
        <Form.Item name="performed_at" label="Done on" rules={[{ required: true, message: 'When was it done?' }]}>
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="DD MMM YYYY, HH:mm"
            style={{ width: '100%' }}
            disabledDate={(day) => day.isAfter(dayjs(), 'day')}
          />
        </Form.Item>
        <Form.Item name="result" label="Result" rules={[{ required: true }]}>
          <Select
            options={Object.entries(SERVICE_RESULT_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </Form.Item>
        <Form.Item
          label="Next due"
          extra={
            interval !== null
              ? `Proposed from the calibration plan (${intervalLabel(interval).toLowerCase()}). Change it to the date on the certificate if it differs.`
              : 'Set a date only when this work repeats on a schedule.'
          }
        >
          <Space direction="vertical" style={{ width: '100%' }}>
            <Space wrap>
              {presets.map((preset) => (
                <Button key={preset.label} size="small" onClick={() => applyDuePreset(preset.months)}>
                  {preset.label}
                </Button>
              ))}
            </Space>
            <Form.Item
              name="next_due_at"
              noStyle
              dependencies={['performed_at']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value: Dayjs | null | undefined) {
                    const performedAt = getFieldValue('performed_at') as Dayjs | undefined;
                    if (!value || !performedAt || value.isAfter(performedAt)) return Promise.resolve();
                    return Promise.reject(new Error('The next due date must be after the service date.'));
                  },
                }),
              ]}
            >
              <DatePicker
                format="DD MMM YYYY"
                style={{ width: '100%' }}
                placeholder="No fixed date"
                aria-label="Next due date"
              />
            </Form.Item>
          </Space>
        </Form.Item>
        <Form.Item name="vendor" label="Done by (company)">
          <Input maxLength={255} placeholder="Leave empty for in-house work" />
        </Form.Item>
        <Form.Item name="certificate_no" label="Certificate or report number">
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item label="Certificate file" extra={`PDF, PNG or JPEG, at most ${MAX_CERTIFICATE_MB} MB.`}>
          <Upload
            accept={CERTIFICATE_ACCEPT}
            maxCount={1}
            fileList={files}
            beforeUpload={(file) => {
              if (file.size > MAX_CERTIFICATE_MB * 1024 * 1024) {
                notify.error(`Files are limited to ${MAX_CERTIFICATE_MB} MB.`);
                return Upload.LIST_IGNORE;
              }
              setFiles([{ uid: file.uid, name: file.name, status: 'done', originFileObj: file }]);
              return false;
            }}
            onRemove={() => setFiles([])}
          >
            <Button icon={<UploadOutlined />}>Choose file</Button>
          </Upload>
        </Form.Item>
        <Form.Item name="notes" label="Notes">
          <Input.TextArea rows={3} maxLength={2000} showCount />
        </Form.Item>
      </Form>
    </FormDialog>
  );
}

export default RecordServiceModal;
