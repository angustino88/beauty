import React, { useState } from 'react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  Radio,
  Select,
} from '@/components/ui/controls';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { ToolOutlined, ExclamationCircleOutlined } from '@/shared/icons';
import dayjs, { type Dayjs } from 'dayjs';
import {
  BOOKING_ACCESS_LABELS,
  CONDITION_LABELS,
  DOWNTIME_REASON_LABELS,
  parseDowntimeBookingConflicts,
  type DowntimeBookingAccess,
  type DowntimeConflictBooking,
  type DowntimeKind,
  type DowntimeReason,
  type ResourceType,
  type ScheduleDowntimeRequest,
} from '../resourceStatus';
import { useCreateDowntimeMutation } from '../downtimeApi';
import styles from './Downtime.module.css';
import { FormDialog } from '@/components/ui/form-dialog';

interface ScheduleDowntimeModalProps {
  open: boolean;
  resourceType: ResourceType;
  resourceId: number;
  resourceName?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

interface DurationPreset {
  label: string;
  hours: number | 'eod' | null;
}

const DURATION_PRESETS: DurationPreset[] = [
  { label: '+1 Hour', hours: 1 },
  { label: '+4 Hours', hours: 4 },
  { label: 'End of day', hours: 'eod' },
  { label: '24 Hours', hours: 24 },
  { label: '48 Hours', hours: 48 },
  { label: 'Open-ended', hours: null },
];

interface FormValues {
  condition: 'in_maintenance' | 'out_of_service';
  reason: DowntimeReason;
  kind?: DowntimeKind;
  starts_at?: Dayjs;
  ends_at?: Dayjs;
  notes?: string;
  booking_access?: DowntimeBookingAccess;
}

interface ApiProblemDetail {
  field?: string | null;
  code?: string;
  message?: string;
}

interface ApiErrorResponse {
  data?: {
    error?: {
      code?: string;
      message?: string;
      details?: ApiProblemDetail[];
    };
    message?: string;
    detail?: string;
  };
  status?: number;
}

export const ScheduleDowntimeModal: React.FC<ScheduleDowntimeModalProps> = ({
  open,
  resourceType,
  resourceId,
  resourceName,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [createDowntime, { isLoading }] = useCreateDowntimeMutation();
  const [conflicts, setConflicts] = useState<DowntimeConflictBooking[] | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string>('');
  const [lastPayload, setLastPayload] = useState<ScheduleDowntimeRequest | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const watchedCondition = Form.useWatch('condition', form) ?? 'in_maintenance';
  // Lab operators can keep booking the benches of a room, station or bench; equipment windows always close.
  const supportsBookingAccess = resourceType !== 'equipment';
  const watchedStartsAt = Form.useWatch('starts_at', form);

  const resetState = () => {
    form.resetFields();
    setConflicts(null);
    setConflictMessage('');
    setLastPayload(null);
    setActivePreset(null);
  };

  const handleCancel = () => {
    resetState();
    onClose();
  };

  const applyDurationPreset = (preset: DurationPreset) => {
    const base: Dayjs = watchedStartsAt || dayjs();
    const end = preset.hours === null ? null : preset.hours === 'eod' ? base.endOf('day').startOf('minute') : base.add(preset.hours, 'hour');
    form.setFieldValue('ends_at', end);
    setActivePreset(preset.label);
    void form.validateFields(['ends_at']).catch(() => undefined);
  };

  const handleSubmit = async (values: FormValues) => {
    const startsAtIso = values.starts_at
      ? values.starts_at.toISOString()
      : dayjs().toISOString();
    const endsAtIso = values.ends_at ? values.ends_at.toISOString() : null;

    // Default kind: planned if starts later, else unplanned
    const autoKind: DowntimeKind = values.kind
      ? values.kind
      : values.starts_at && values.starts_at.isAfter(dayjs().add(5, 'minutes'))
        ? 'planned'
        : 'unplanned';

    const payload: ScheduleDowntimeRequest = {
      resource_type: resourceType,
      resource_id: resourceId,
      condition: values.condition,
      reason: values.reason || 'other',
      kind: autoKind,
      starts_at: startsAtIso,
      ends_at: endsAtIso,
      notes: values.notes ? values.notes.slice(0, 2000) : undefined,
      cancel_conflicting_bookings: false,
      booking_access: supportsBookingAccess ? values.booking_access ?? 'closed' : 'closed',
    };

    setLastPayload(payload);

    try {
      await createDowntime(payload).unwrap();
      notify.success('Downtime scheduled');
      resetState();
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const apiErr = err as ApiErrorResponse;
      const errorObj = apiErr.data?.error;
      const errorCode = errorObj?.code;

      if (errorCode === 'downtime_booking_conflict') {
        const parsed = parseDowntimeBookingConflicts(errorObj?.details);
        setConflicts(parsed);
        setConflictMessage(
          errorObj?.message ||
            'Bookings overlap this downtime window. Cancel them or choose another period.',
        );
        return;
      }

      if (errorCode === 'downtime_overlap') {
        notify.warning('Overlapping downtime window', {
          description: getApiErrorMessage(err, 'This resource already has downtime scheduled in that period.'),
        });
        return;
      }

      if (errorCode === 'downtime_not_allowed') {
        notify.error('Downtime not allowed', {
          description: getApiErrorMessage(
            err,
            'This resource is not currently in service and cannot have downtime scheduled.',
          ),
        });
        return;
      }

      notify.error('Unable to schedule downtime', {
        description: getApiErrorMessage(err, 'Please review the downtime window and try again.'),
      });
    }
  };

  const handleConfirmConflict = async () => {
    if (!lastPayload) return;
    try {
      await createDowntime({
        ...lastPayload,
        cancel_conflicting_bookings: true,
      }).unwrap();
      notify.success('Downtime scheduled', {
        description: 'Conflicting bookings have been cancelled.',
      });
      resetState();
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      notify.error('Unable to schedule downtime', {
        description: getApiErrorMessage(err, 'Please try again.'),
      });
    }
  };

  return (
    <>
      <FormDialog
        open={open && !conflicts}
        title={`Schedule downtime · ${resourceName || `${resourceType} #${resourceId}`}`}
        description="Plan maintenance or an out-of-service window. Overlapping bookings require confirmation."
        submitLabel="Schedule downtime"
        busy={isLoading}
        onSubmit={() => form.submit()}
        onCancel={handleCancel}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            condition: 'in_maintenance',
            reason: 'maintenance',
            starts_at: dayjs(),
            booking_access: 'closed',
          }}
          onFinish={handleSubmit}
        >
          {/* Visual Condition Picker Cards */}
          <Form.Item
            name="condition"
            label="Target condition"
            rules={[{ required: true, message: 'Please select condition' }]}
          >
            <div className={styles.conditionCards}>
              <div
                className={`${styles.conditionCard} ${
                  watchedCondition === 'in_maintenance' ? styles.conditionSelectedMaintenance : ''
                }`}
                onClick={() => form.setFieldValue('condition', 'in_maintenance')}
              >
                <div className={styles.conditionTitle} style={{ color: 'var(--lm-warning-fg)' }}>
                  <ToolOutlined />
                  <span>{CONDITION_LABELS.in_maintenance}</span>
                </div>
                <span className={styles.conditionDesc}>
                  Routine servicing, inspection, firmware update, or calibration.
                </span>
              </div>

              <div
                className={`${styles.conditionCard} ${
                  watchedCondition === 'out_of_service' ? styles.conditionSelectedOutOfService : ''
                }`}
                onClick={() => form.setFieldValue('condition', 'out_of_service')}
              >
                <div className={styles.conditionTitle} style={{ color: 'var(--lm-danger-fg)' }}>
                  <ExclamationCircleOutlined />
                  <span>{CONDITION_LABELS.out_of_service}</span>
                </div>
                <span className={styles.conditionDesc}>
                  Hardware failure, physical hazard, breakdown, or shutdown.
                </span>
              </div>
            </div>
          </Form.Item>

          <Form.Item
            name="reason"
            label="Reason"
            rules={[{ required: true, message: 'Please select a reason' }]}
          >
            <Select placeholder="Select primary reason">
              {(Object.keys(DOWNTIME_REASON_LABELS) as DowntimeReason[]).map((r) => (
                <Select.Option key={r} value={r}>
                  {DOWNTIME_REASON_LABELS[r]}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="kind" label="Kind (schedule classification)">
            <Radio.Group>
              <Radio value={undefined}>Auto (based on start time)</Radio>
              <Radio value="planned">Planned Maintenance</Radio>
              <Radio value="unplanned">Unplanned Incident</Radio>
            </Radio.Group>
          </Form.Item>

          {supportsBookingAccess && (
            <Form.Item
              name="booking_access"
              label="Who can still book?"
              tooltip="Lab operators (Lab Coordinators and Lab Administrators) can keep booking the covered benches, for example to do the maintenance work. Their existing bookings are kept."
            >
              <Radio.Group>
                <Radio value="closed">{BOOKING_ACCESS_LABELS.closed}</Radio>
                <Radio value="lab_operators">{BOOKING_ACCESS_LABELS.lab_operators}</Radio>
              </Radio.Group>
            </Form.Item>
          )}

          <Form.Item
            name="starts_at"
            label="Starts At"
            rules={[{ required: true, message: 'Start time is required' }]}
          >
            <DatePicker showTime format="DD MMM YYYY, HH:mm" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label="Ends at (estimated end / duration)"
            tooltip="Leave blank for an open-ended outage that lasts until it is resolved manually"
          >
            <div className={styles.presetRow}>
              <span className={styles.presetLabel}>Quick presets:</span>
              {DURATION_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  size="small"
                  className={`${styles.presetBtn} ${activePreset === preset.label ? styles.presetBtnActive : ''}`}
                  onClick={() => applyDurationPreset(preset)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            {/* Only the picker is bound to the field; the presets above write to it through the form. */}
            <Form.Item
              name="ends_at"
              noStyle
              dependencies={['starts_at']}
              rules={[
                ({ getFieldValue }) => ({
                  validator: (_, value?: Dayjs | null) => {
                    const start = getFieldValue('starts_at') as Dayjs | undefined;
                    return !value || !start || value.isAfter(start)
                      ? Promise.resolve()
                      : Promise.reject(new Error('The end must be after the start'));
                  },
                }),
              ]}
            >
              <DatePicker
                showTime
                format="DD MMM YYYY, HH:mm"
                placeholder="Open-ended (until resolved)"
                style={{ width: '100%' }}
                onChange={() => setActivePreset(null)}
                disabledDate={(current) =>
                  watchedStartsAt ? current && current.isBefore(watchedStartsAt, 'day') : false
                }
              />
            </Form.Item>
          </Form.Item>

          <Form.Item name="notes" label="Technician notes / context">
            <Input.TextArea
              rows={3}
              maxLength={2000}
              showCount
              placeholder="Provide reason details, work ticket numbers, or technician notes..."
            />
          </Form.Item>
        </Form>
      </FormDialog>

      {/* Conflict Confirmation Dialog */}
      <FormDialog
        open={Boolean(conflicts)}
        title="Downtime booking conflict"
        description="Review the affected bookings before confirming cancellation."
        submitLabel="Cancel bookings & schedule"
        destructive busy={isLoading}
        cancelLabel="Choose another period"
        onSubmit={handleConfirmConflict}
        onCancel={() => {
          setConflicts(null);
          setConflictMessage('');
        }}
      >
        <InlineAlert
          variant="warning"
          title="Overlapping bookings detected"
          description={conflictMessage}
        />
        <div style={{ marginTop: 12 }}>
          <strong>The following bookings will be cancelled:</strong>
          <ul className={styles.conflictList}>
            {conflicts?.map((c) => (
              <li key={`${c.kind}-${c.id}`} className={styles.conflictItem}>
                <span className={styles.conflictBookingLink}>#{c.id}: </span>
                {c.message}
              </li>
            ))}
          </ul>
        </div>
      </FormDialog>
    </>
  );
};

export default ScheduleDowntimeModal;
