import { useEffect, useMemo, useState } from 'react';
import { DatePicker, Form, Input, Select } from '@/components/ui/controls';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { usePagedOptions } from '@/shared/hooks/usePagedOptions';
import { FormDialog } from '@/components/ui/form-dialog';
import { equipmentStatusLabel, equipmentStatusTone, equipmentStatusValue } from '../../utils/equipmentStatus';
import {
  firstBorrowBlocker,
  getAvailableStatusStep,
  getEquipmentStatusActionOptions,
  isLifecycleTargetBlocked,
  type EquipmentStatusActionValue,
} from '../../utils/equipmentStatusActions';
import styles from './EquipmentStatus.module.css';
import { StatusBadge } from '@/shared/components/StatusBadge';
import dayjs, { type Dayjs } from 'dayjs';
import type {
  EquipmentChangeCondition,
  EquipmentChangeLifecycle,
  EquipmentHandOver,
  EquipmentPlacementWrite,
  EquipmentReturn,
} from '@/shared/api/generated/api';
import type { EquipmentItem } from '../../../types/equipment';
import { userLabel } from '@/shared/utils/userRef';
import { calibrationStatusOf, isCalibrationWarning } from '@/features/maintenance/serviceRecords';
import {
  DOWNTIME_REASON_LABELS,
  parseDowntimeBookingConflicts,
  type DowntimeReason,
} from '@/features/spaces/shared/resourceStatus';

export default function EquipmentStatus({ status }: { status: unknown }) {
  return <StatusBadge tone={equipmentStatusTone(status)} label={equipmentStatusLabel(status)} className={styles.badge} />;
}

export type EquipmentStatusAction =
  | { action: 'condition'; body: EquipmentChangeCondition }
  | { action: 'lifecycle'; body: EquipmentChangeLifecycle }
  | { action: 'placement'; body: EquipmentPlacementWrite }
  | { action: 'clear-placement' }
  | { action: 'hand-over'; body: EquipmentHandOver }
  | { action: 'return'; body: EquipmentReturn };

interface UpdateEquipmentStatusModalProps {
  open: boolean;
  record: EquipmentItem;
  capabilities: string[];
  benchOptions: Array<{ id: number; name: string; sku?: string | null }>;
  roomOptions: Array<{ id: number; name: string; sku?: string | null }>;
  stationOptions: Array<{ id: number; name: string; sku?: string | null }>;
  loadingOptions?: boolean;
  onSearchLocations: (value: string) => void;
  onSave: (payload: EquipmentStatusAction) => Promise<void>;
  onCancel: () => void;
}

type DisplayAction = EquipmentStatusActionValue;
interface FormValues {
  action: DisplayAction;
  reason?: string;
  receiving_organisation?: string;
  transfer_date?: Dayjs;
  bench_id?: number;
  borrower_id?: number | null;
  borrower_name?: string;
  borrower_contact?: string;
  purpose?: string;
  due_at?: Dayjs;
  condition_out?: string;
  condition_in?: string;
  return_target?: 'room' | 'station' | 'bench' | 'note';
  return_target_id?: number;
  location_note?: string;
  downtime_reason?: DowntimeReason;
  expected_back?: Dayjs | null;
  return_condition?: 'operational' | 'in_maintenance' | 'out_of_service';
}

/** The bookings a downtime window would cancel, when the server refused it for them; otherwise null. */
function downtimeConflicts(error: unknown): string[] | null {
  const body = (error as { data?: { error?: { code?: string; details?: { field?: string | null; code?: string; message?: string }[] } } })
    ?.data?.error;
  if (body?.code !== 'downtime_booking_conflict') return null;
  return parseDowntimeBookingConflicts(body.details).map((booking) => (booking.message || `Booking #${booking.id}`).replace(/\.$/, ''));
}

/** What each status asks for in its text field. Every status change is recorded, so the field is always required. */
const REASON_FIELD: Partial<Record<DisplayAction, { label: string; placeholder: string }>> = {
  maintenance: { label: 'Work to be done', placeholder: 'What is being serviced, ticket or vendor reference' },
  broken: { label: 'What is wrong?', placeholder: 'Symptoms, error codes, what happened' },
  lost: { label: 'When and where was it last seen?', placeholder: 'Last known location, date, who had it' },
  transferred: { label: 'Why is it transferred?', placeholder: 'Transfer order, agreement or contact' },
  retired: { label: 'Why is it retired?', placeholder: 'End of life, beyond repair, disposal or asset write-off reference' },
};

const RECORD_RULES = [{ required: true, whitespace: true, message: 'This is needed for the record' }, { max: 500 }];

const RETURN_CONDITION_OPTIONS = [
  { value: 'operational', label: 'Works as expected' },
  { value: 'in_maintenance', label: 'Needs maintenance' },
  { value: 'out_of_service', label: 'Broken' },
];

/** The text asked for when a unit comes back into service from planned, transferred or lost. */
function returnToServiceField(life: string | undefined, condition: string | undefined) {
  if (life === 'lost') return { label: 'How was it found?', placeholder: 'Who found it, when, any damage' };
  if (life === 'planned') return { label: 'Commissioning note', placeholder: 'Installed, checked and accepted by ...' };
  if (life === 'transferred_out') return { label: 'How did it come back?', placeholder: 'Returned by, agreement, date' };
  if (condition !== 'operational') return { label: 'What was done?', placeholder: 'Repair or service done, parts replaced' };
  return null;
}

const actionLabels: Record<DisplayAction, string> = {
  available: 'Continue', in_use: 'Assign to bench', borrowed: 'Hand over equipment',
  maintenance: 'Mark for maintenance', broken: 'Mark as broken', lost: 'Mark as lost',
  transferred: 'Transfer equipment', retired: 'Retire equipment',
};

const getSuccessMessage = (action: DisplayAction, itemName: string): string => {
  const outcomes: Record<DisplayAction, string> = {
    available: 'status updated',
    in_use: 'assigned to bench',
    borrowed: 'handed over',
    maintenance: 'marked for maintenance',
    broken: 'marked as out of service',
    lost: 'marked as lost',
    transferred: 'transfer recorded',
    retired: 'retired',
  };

  return `${itemName} ${outcomes[action]}`;
};

export function UpdateEquipmentStatusModal({
  open, record, capabilities, benchOptions, roomOptions, stationOptions, loadingOptions = false,
  onSearchLocations, onSave, onCancel,
}: UpdateEquipmentStatusModalProps) {
  const [form] = Form.useForm<FormValues>();
  const action = Form.useWatch('action', form);
  const returnTarget = Form.useWatch('return_target', form);
  const returnCondition = Form.useWatch('return_condition', form);
  const borrowerId = Form.useWatch('borrower_id', form);
  // Accounts are a paginated list: the first page loads when the list opens, more load on scroll,
  // and typing searches usernames on the server.
  const borrowers = usePagedOptions({
    path: '/api/users',
    searchParam: 'username',
    noun: 'accounts',
    enabled: open,
    toOption: (user: { id: number; username: string; display_name?: string | null }) => ({
      value: user.id,
      label: user.display_name || user.username,
    }),
  });
  const [saving, setSaving] = useState(false);
  const [confirmation, setConfirmation] = useState<{ text: string; resolve: (confirmed: boolean) => void } | null>(null);
  const itemName = record.name?.trim() || record.sku || `Equipment #${record.id}`;
  const life = record.lifecycle_state?.value;
  const condition = record.condition?.value;
  const statusValue = equipmentStatusValue(record.display_status ?? record.status);
  const onBench = record.placement?.target_type?.value === 'bench';
  const onLoan = Boolean(record.loan);
  const statusFacts = useMemo(() => ({
    lifecycle: life,
    condition,
    status: statusValue,
    onBench,
    onLoan,
    calibrationOverdue: Boolean(record.is_calibration_overdue),
  }), [life, condition, statusValue, onBench, onLoan, record.is_calibration_overdue]);
  // The server refuses these while the unit is on a bench or (except lost) on loan; the dialog runs the
  // preparation step first (move off the bench, take the loan back) with the details it needs.
  const needsPreparation = isLifecycleTargetBlocked(action, statusFacts);
  const serviceField = returnToServiceField(life, condition);
  const returnDamaged = action !== 'in_use' && Boolean(returnCondition) && returnCondition !== 'operational';
  const borrowBlocker = firstBorrowBlocker(statusFacts, capabilities);
  // Owner decision D1: "needed" and "due soon" only warn; "overdue" is refused by the server.
  const calibration = calibrationStatusOf(record);
  const calibrationWarning = isCalibrationWarning(calibration)
    ? calibration === 'due_soon'
      ? `Calibration is due ${record.next_calibration_due_at ? dayjs(String(record.next_calibration_due_at)).format('DD MMM YYYY') : 'soon'}.`
      : 'No passing calibration is on record for this unit.'
    : undefined;

  const availableReason = useMemo(() => {
    if (life === 'planned' || life === 'lost' || life === 'transferred_out') return 'Return to service';
    if (life === 'retired') return undefined;
    if (condition !== 'operational') return 'Restore operational condition';
    if (onLoan) return 'Return the loan';
    if (onBench) return 'Move off the bench';
    if (record.is_calibration_overdue) return 'Calibration is overdue; record a calibration first.';
    return undefined;
  }, [condition, life, onBench, onLoan, record.is_calibration_overdue]);

  const availableActionable = life !== 'retired' && (life === 'planned' || life === 'lost' || life === 'transferred_out'
    || condition !== 'operational' || onLoan || onBench);
  const actionOptions = useMemo(() => getEquipmentStatusActionOptions(statusFacts, capabilities),
    [statusFacts, capabilities]);
  const showReturnLocation = action === 'available' && !onLoan && onBench && life === 'in_service' && condition === 'operational';
  const currentAvailableStep = getAvailableStatusStep(statusFacts);
  const location = record.placement?.bench?.name ?? record.placement?.station?.name
    ?? record.placement?.room?.name ?? record.placement?.location_note ?? 'Location unknown';
  const borrower = record.loan?.borrower_name || userLabel(record.loan?.borrower) || 'Borrower';
  const availableButtonText = life === 'lost' ? 'Mark as found'
    : availableReason === 'Return the loan' ? 'Return loan'
    : availableReason === 'Move off the bench' ? 'Move equipment'
      : availableReason === 'Return to service' ? 'Return to service'
        : availableReason === 'Restore operational condition' ? 'Restore condition' : 'Update status';
  const submitDisabled = !action || action === 'available' && !availableActionable
    || action === 'borrowed' && Boolean(borrowBlocker);

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ transfer_date: dayjs() });
    }
  }, [form, open, record.id]);

  const submit = async () => {
    try {
      const values = await form.validateFields();
      let payload: EquipmentStatusAction | undefined;
      const makePlacement = (target: 'room' | 'station' | 'bench' | 'note', id?: number, note?: string): EquipmentPlacementWrite => ({
        ...(target !== 'note' && id ? { [`${target}_id`]: id } : {}),
        ...(target === 'note' || note?.trim() ? { location_note: note?.trim() } : {}),
        ...(target === 'bench' ? { role: 'default', position: 0 } : {}),
      });
      const returnBody = (): EquipmentReturn => ({
        condition: values.return_condition ?? 'operational',
        ...(values.condition_in?.trim() ? { condition_in: values.condition_in.trim() } : {}),
        ...(values.return_target ? values.return_target === 'note'
          ? { location_note: values.location_note?.trim() }
          : { [`${values.return_target}_id`]: values.return_target_id } : {}),
      });
      const reason = values.reason?.trim() ?? '';
      switch (values.action) {
        case 'maintenance':
        case 'broken': {
          const target = values.action === 'maintenance' ? 'in_maintenance' : 'out_of_service';
          // Opens a downtime window (or switches the one in place) with the record, the reason and the
          // expected end; the server asks before cancelling bookings it overlaps.
          payload = { action: 'condition', body: {
            condition: target, reason,
            downtime_reason: values.downtime_reason ?? (target === 'in_maintenance' ? 'maintenance' : 'fault'),
            ends_at: values.expected_back?.toISOString() ?? null,
          } };
          break;
        }
        case 'in_use':
          // On loan it cannot be placed: the loan is closed and the unit put on the bench in one request.
          payload = onLoan
            ? { action: 'return', body: {
              condition: 'operational', bench_id: values.bench_id,
              ...(values.condition_in?.trim() ? { condition_in: values.condition_in.trim() } : {}),
            } }
            : { action: 'placement', body: makePlacement('bench', values.bench_id) };
          break;
        case 'borrowed': payload = { action: 'hand-over', body: {
          borrower_id: values.borrower_id, borrower_name: values.borrower_name?.trim(),
          borrower_contact: values.borrower_contact?.trim(), purpose: values.purpose?.trim(),
          due_at: values.due_at?.toISOString() ?? '', condition_out: values.condition_out?.trim(),
        } }; break;
        case 'lost': payload = { action: 'lifecycle', body: { lifecycle_state: 'lost', reason } }; break;
        case 'transferred': payload = { action: 'lifecycle', body: {
          lifecycle_state: 'transferred_out', receiving_organisation: values.receiving_organisation?.trim(),
          transfer_date: values.transfer_date?.format('YYYY-MM-DD'), reason,
        } }; break;
        case 'retired': payload = { action: 'lifecycle', body: { lifecycle_state: 'retired', reason } }; break;
        case 'available':
          if (life !== 'in_service') payload = { action: 'lifecycle', body: { lifecycle_state: 'in_service', reason } };
          else if (condition !== 'operational') payload = { action: 'condition', body: { condition: 'operational', reason } };
          else if (onLoan) payload = { action: 'return', body: returnBody() };
          else if (onBench) payload = values.return_target === 'note'
            ? { action: 'placement', body: { location_note: values.location_note?.trim() } }
            : values.return_target ? { action: 'placement', body: makePlacement(values.return_target, values.return_target_id, values.location_note) }
              : { action: 'clear-placement' };
          break;
      }
      if (!payload) {
        if (record.is_calibration_overdue) {
          notify.info('Calibration required', {
            description: 'Record a calibration to clear the overdue status.',
          });
        }
        return;
      }
      /** Save; when the server refuses because bookings overlap the downtime, ask, then cancel them. */
      const saveStep = async (step: EquipmentStatusAction): Promise<boolean> => {
        setSaving(true);
        try {
          await onSave(step);
          return true;
        } catch (error) {
          const conflicts = downtimeConflicts(error);
          if (!conflicts || (step.action !== 'condition' && step.action !== 'return')) throw error;
          setSaving(false);
          const text = `These bookings overlap the downtime and will be cancelled: ${conflicts.join('; ')}. Continue?`;
          const confirmed = await new Promise<boolean>((resolve) => setConfirmation({ text, resolve }));
          if (!confirmed) return false;
          setSaving(true);
          await onSave({ ...step, body: { ...step.body, cancel_conflicting_bookings: true } } as EquipmentStatusAction);
          return true;
        }
      };
      const finish = () => {
        notify.success(getSuccessMessage(values.action, itemName));
        onCancel();
      };
      if (payload.action === 'condition' || payload.action === 'return' && values.action !== 'retired' && values.action !== 'transferred') {
        if (!await saveStep(payload)) return;
        finish();
        return;
      }
      if (values.action === 'available' && currentAvailableStep !== 'none') {
        setSaving(true);
        await onSave(payload);
        // A found unit is placed where it was found, so its location is not left at "unknown".
        if (life === 'lost' && values.return_target) {
          await onSave({ action: 'placement', body: makePlacement(values.return_target, values.return_target_id, values.location_note) });
        }
        notify.success(getSuccessMessage(values.action, itemName));
        onCancel();
        return;
      }
      if (['lost', 'transferred', 'retired'].includes(values.action)) {
        const confirmation = values.action === 'lost'
          ? 'Mark this item lost? Any open loan will be closed as lost, non-bench placement will be closed, reservations cancelled, and condition reset to operational.'
          : `${values.action === 'retired' ? 'Retiring is final. ' : ''}Continue with ${values.action}? Any loan must be returned and bench placement removed first. Non-bench placement will be closed, reservations cancelled, and condition reset to operational.`;
        const confirmed = await new Promise<boolean>((resolve) => setConfirmation({ text: confirmation, resolve }));
        if (!confirmed) return;
      }
      if (values.action === 'lost' || values.action === 'transferred' || values.action === 'retired') {
        setSaving(true);
        if (values.action === 'lost' && onLoan) {
          await onSave(payload);
          notify.success(getSuccessMessage(values.action, itemName));
          onCancel();
          return;
        }
        if (values.action !== 'lost' && onLoan) {
          // Two steps: take the loan back, then change the lifecycle. Both must run, or the unit only
          // comes back from loan while the person was told it was retired or transferred.
          if (!await saveStep({ action: 'return', body: returnBody() })) return;
          await onSave(payload);
          notify.success(getSuccessMessage(values.action, itemName));
          onCancel();
          return;
        }
        if (onBench) {
          await onSave({ action: 'placement', body: values.return_target === 'note'
            ? { location_note: values.location_note?.trim() }
            : { [`${values.return_target}_id`]: values.return_target_id } });
          await onSave(payload);
          notify.success(getSuccessMessage(values.action, itemName));
          onCancel();
          return;
        }
        await onSave(payload);
        notify.success(getSuccessMessage(values.action, itemName));
        onCancel();
        return;
      }
      setSaving(true);
      await onSave(payload);
      notify.success(getSuccessMessage(values.action, itemName));
      onCancel();
    } catch (error) {
      if (!(error && typeof error === 'object' && 'errorFields' in error) && !(error instanceof Error && error.message === 'cancelled')) {
        notify.error('Unable to update equipment status', {
          description: getApiErrorMessage(error, 'Please try again.'),
        });
      }
    } finally { setSaving(false); }
  };

  return <>
  <FormDialog
    narrow
    title="Change status"
    description="Each change is kept in the equipment history."
    open={open}
    onCancel={onCancel}
    onSubmit={submit}
    submitLabel={action === 'available' ? availableButtonText : action ? actionLabels[action] : 'Update status'}
    submitDisabled={submitDisabled}
    busy={saving}
  >
    <section className={styles.summary} aria-label="Current status">
      <div className={styles.summaryMain}>
        <div className={styles.identity}>
          <strong>{record.name || record.sku || `Equipment #${record.id}`}</strong>
          {record.name && record.sku && record.name !== record.sku && <span className={styles.sku}>{record.sku}</span>}
        </div>
        <EquipmentStatus status={record.display_status ?? record.status} />
      </div>
      {(record.loan || record.placement || record.is_calibration_overdue) && <dl className={styles.summaryDetails}>
        {record.loan && <><dt>Borrower</dt><dd>{borrower}</dd>
          <dt>Due</dt><dd className={record.loan.is_overdue ? styles.overdue : undefined}>{dayjs(record.loan.due_at).format('DD MMM YYYY, HH:mm')}{record.loan.is_overdue ? ' (overdue)' : ''}</dd></>}
        {record.placement && <><dt>Location</dt><dd>{location}</dd></>}
        {record.is_calibration_overdue && <><dt>Calibration</dt><dd className={styles.overdue}>Overdue</dd></>}
      </dl>}
    </section>
    <Form form={form} layout="vertical" className={styles.form}>
      <Form.Item name="action" label="Change status to" rules={[{ required: true, message: 'Choose a status' }]}>
        <Select placeholder="Choose a status" options={actionOptions} onChange={(value: DisplayAction) => form.setFieldsValue({ return_target: undefined, return_target_id: undefined, location_note: undefined, downtime_reason: value === 'broken' ? 'fault' : 'maintenance', expected_back: undefined, return_condition: 'operational' })} optionRender={(option) => <span title={option.value === 'borrowed' ? borrowBlocker : undefined}>{option.label}</span>} />
      </Form.Item>
      {action && <div className={styles.actionFields}>
        {action === 'available' && availableReason && (availableActionable || record.is_calibration_overdue) && <InlineAlert className={styles.notice} variant="info" compact title={availableActionable ? availableReason : 'Calibration is overdue'} description={availableActionable ? (currentAvailableStep === 'return' ? 'The loan is closed. If another step remains, the status shows it afterwards.' : 'If another step remains, the status shows it afterwards.') : 'Record a calibration to clear the overdue status.'} />}
        {action === 'available' && life === 'lost' && <InlineAlert className={styles.notice} variant="info" compact title="Found equipment returns in Maintenance" description="Say where it is now. It is checked in Maintenance first; set it to Available once it has been inspected." />}
        {(action === 'lost' || action === 'transferred' || action === 'retired') && onBench && <InlineAlert className={styles.notice} variant="warning" compact title="This action moves the unit off its bench to the selected room, station, or location note first." />}
        {needsPreparation && onLoan && <InlineAlert className={styles.notice} variant="warning" compact title="The open loan is returned first, with the condition it came back in." />}
        {(action === 'borrowed' || action === 'in_use') && calibrationWarning && <InlineAlert className={styles.notice} variant="warning" compact title={calibrationWarning} description="You can still continue. Check that the unit is fit for measurements that need a valid calibration." />}
        {action === 'retired' && <InlineAlert className={styles.notice} variant="warning" compact title="Retirement is final" description="You are asked to confirm before it is saved." />}
        {(action === 'maintenance' || action === 'broken') && <div className={styles.fieldGrid}>
          <Form.Item name="downtime_reason" label="Reason" rules={[{ required: true, message: 'Choose a reason' }]}><Select options={(Object.keys(DOWNTIME_REASON_LABELS) as DowntimeReason[]).map((value) => ({ value, label: DOWNTIME_REASON_LABELS[value] }))} /></Form.Item>
          <Form.Item name="expected_back" label="Expected back" extra="Leave empty when not known." rules={[{ validator: (_, value: Dayjs | null | undefined) => !value || value.isAfter(dayjs()) ? Promise.resolve() : Promise.reject(new Error('Choose a time in the future')) }]}><DatePicker showTime={{ format: 'HH:mm' }} format="DD MMM YYYY, HH:mm" style={{ width: '100%' }} placeholder="Not known" /></Form.Item>
        </div>}
        {action && REASON_FIELD[action] && <Form.Item name="reason" label={REASON_FIELD[action].label} rules={RECORD_RULES}><Input.TextArea rows={3} maxLength={500} showCount placeholder={REASON_FIELD[action].placeholder} /></Form.Item>}
        {action === 'available' && serviceField && <Form.Item name="reason" label={serviceField.label} rules={RECORD_RULES}><Input.TextArea rows={3} maxLength={500} showCount placeholder={serviceField.placeholder} /></Form.Item>}
        {action === 'available' && life === 'lost' && <div className={styles.fieldGrid}>
          <Form.Item name="return_target" label="Where is it now?" rules={[{ required: true, message: 'Choose where it is kept' }]}><Select placeholder="Choose a location type" options={[{ value: 'room', label: 'Room' }, { value: 'station', label: 'Station' }, { value: 'note', label: 'Location note' }]} /></Form.Item>
          {returnTarget === 'note' && <Form.Item name="location_note" label="Location note" rules={[{ required: true, whitespace: true }]}><Input placeholder="Describe where it is kept" /></Form.Item>}
          {returnTarget && returnTarget !== 'note' && <Form.Item name="return_target_id" label={`Select ${returnTarget}`} rules={[{ required: true }]}><Select showSearch filterOption={false} onSearch={onSearchLocations} options={(returnTarget === 'room' ? roomOptions : stationOptions).map(({ id, name, sku }) => ({ value: id, label: sku ? `${sku} — ${name}` : name }))} loading={loadingOptions} placeholder="Search for a location" /></Form.Item>}
        </div>}
        {action === 'transferred' && <div className={styles.fieldGrid}>
          <Form.Item name="receiving_organisation" label="Receiving organisation" rules={[{ required: true, whitespace: true, message: 'Enter a receiving organisation' }]}><Input maxLength={255} placeholder="Organisation name" /></Form.Item>
          <Form.Item name="transfer_date" label="Transfer date" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} /></Form.Item>
        </div>}
        {action === 'in_use' && <Form.Item name="bench_id" label="Assign to bench" rules={[{ required: true, message: 'Select a bench' }]}><Select showSearch optionFilterProp="label" placeholder="Search for a bench" options={benchOptions.map(({ id, name, sku }) => ({ value: id, label: sku ? `${sku} — ${name}` : name }))} loading={loadingOptions} /></Form.Item>}
        {action === 'borrowed' && <>
          {borrowBlocker && <InlineAlert className={styles.notice} variant="warning" compact title={borrowBlocker} />}
          <div className={styles.fieldGrid}>
            <Form.Item name="borrower_id" label="Account borrower" extra="Choose an account or enter a borrower name."><Select allowClear {...borrowers.selectProps} placeholder="Choose an account, or type a username (optional)" options={borrowers.options} /></Form.Item>
            <Form.Item name="borrower_name" label="Borrower name" rules={[{ required: borrowerId == null, whitespace: true, message: 'Enter a borrower name' }]}><Input placeholder="Full name" /></Form.Item>
            <Form.Item name="borrower_contact" label="Contact"><Input placeholder="Email or phone (optional)" /></Form.Item>
            <Form.Item name="due_at" label="Due date and time" rules={[{ required: true, validator: (_, value: Dayjs | undefined) => value?.isAfter(dayjs()) ? Promise.resolve() : Promise.reject(new Error('Choose a future due date')) }]}><DatePicker showTime={{ format: 'HH:mm' }} format="DD MMM YYYY, HH:mm" style={{ width: '100%' }} /></Form.Item>
          </div>
          <Form.Item name="purpose" label="Purpose"><Input.TextArea rows={2} placeholder="Reason for borrowing (optional)" /></Form.Item>
          <Form.Item name="condition_out" label="Condition at hand-over"><Input placeholder="Notes about its condition (optional)" /></Form.Item>
        </>}
        {action === 'in_use' && onLoan && <InlineAlert className={styles.notice} variant="info" compact title="The loan is closed and the unit goes onto the bench in one step." description="It goes back in use, so it must work. If it came back damaged, choose Available and record its condition instead." />}
        {(action === 'available' || action === 'transferred' || action === 'retired') && onLoan && life === 'in_service' && condition === 'operational'
          && <Form.Item name="return_condition" label="Condition at return" initialValue="operational" extra="Needs maintenance or Broken takes it out of use right away."><Select options={RETURN_CONDITION_OPTIONS} /></Form.Item>}
        {(action === 'available' || action === 'in_use' || action === 'transferred' || action === 'retired') && onLoan
          && <Form.Item name="condition_in" label={returnDamaged ? 'What is wrong with it?' : 'Notes at return'} rules={returnDamaged ? RECORD_RULES : [{ max: 255 }]}><Input maxLength={255} placeholder={returnDamaged ? 'Damage, missing parts, symptoms' : 'Notes about its condition (optional)'} /></Form.Item>}
        {action === 'available' && onLoan && life === 'in_service' && condition === 'operational' && <div className={styles.fieldGrid}>
          <Form.Item name="return_target" label="Where is it kept now?" extra="Leave empty to keep its current location."><Select allowClear placeholder="Unchanged" options={[{ value: 'room', label: 'Room' }, { value: 'station', label: 'Station' }, { value: 'note', label: 'Location note' }]} /></Form.Item>
          {returnTarget === 'note' && <Form.Item name="location_note" label="Location note" rules={[{ required: true, whitespace: true }]}><Input placeholder="Describe where it is kept" /></Form.Item>}
          {returnTarget && returnTarget !== 'note' && <Form.Item name="return_target_id" label={`Select ${returnTarget}`} rules={[{ required: true }]}><Select showSearch filterOption={false} onSearch={onSearchLocations} options={(returnTarget === 'room' ? roomOptions : stationOptions).map(({ id, name, sku }) => ({ value: id, label: sku ? `${sku} — ${name}` : name }))} loading={loadingOptions} placeholder="Search for a location" /></Form.Item>}
        </div>}
        {(action === 'transferred' || action === 'retired') && onLoan && !onBench && <div className={styles.fieldGrid}>
          <Form.Item name="return_target" label="Return to" rules={[{ required: true, message: 'Choose where the returned equipment will be kept' }]}><Select showSearch filterOption={false} onSearch={onSearchLocations} placeholder="Choose a location" options={[{ value: 'room', label: 'Room' }, { value: 'station', label: 'Station' }, { value: 'note', label: 'Location note' }]} /></Form.Item>
          {returnTarget === 'note' && <Form.Item name="location_note" label="Location note" rules={[{ required: true, whitespace: true }]}><Input placeholder="Describe where it will be kept" /></Form.Item>}
          {returnTarget && returnTarget !== 'note' && <Form.Item name="return_target_id" label={`Select ${returnTarget}`} rules={[{ required: true }]}><Select showSearch filterOption={false} onSearch={onSearchLocations} options={(returnTarget === 'room' ? roomOptions : stationOptions).map(({ id, name, sku }) => ({ value: id, label: sku ? `${sku} — ${name}` : name }))} loading={loadingOptions} placeholder="Search for a location" /></Form.Item>}
        </div>}
        {(action === 'lost' || action === 'transferred' || action === 'retired') && onBench && <div className={styles.fieldGrid}>
          <Form.Item name="return_target" label="Move to" rules={[{ required: true, message: 'Choose a destination before moving off the bench' }]}><Select showSearch filterOption={false} onSearch={onSearchLocations} placeholder="Choose a destination" options={[{ value: 'room', label: 'Room' }, { value: 'station', label: 'Station' }, { value: 'note', label: 'Location note' }]} /></Form.Item>
          {returnTarget === 'note' && <Form.Item name="location_note" label="Location note" rules={[{ required: true, whitespace: true }]}><Input placeholder="Describe where it will be kept" /></Form.Item>}
          {returnTarget && returnTarget !== 'note' && <Form.Item name="return_target_id" label={`Select ${returnTarget}`} rules={[{ required: true }]}><Select showSearch filterOption={false} onSearch={onSearchLocations} options={(returnTarget === 'room' ? roomOptions : stationOptions).map(({ id, name, sku }) => ({ value: id, label: sku ? `${sku} — ${name}` : name }))} loading={loadingOptions} placeholder="Search for a location" /></Form.Item>}
        </div>}
        {showReturnLocation && <div className={styles.fieldGrid}>
          <Form.Item name="return_target" label="Move to" extra="Leave empty to clear the current placement."><Select allowClear placeholder="Choose a location type" options={[{ value: 'room', label: 'Room' }, { value: 'station', label: 'Station' }, { value: 'note', label: 'Location note' }]} /></Form.Item>
          {returnTarget === 'note' && <Form.Item name="location_note" label="Location note" rules={[{ required: true, whitespace: true }]}><Input placeholder="Describe where it will be kept" /></Form.Item>}
          {returnTarget && returnTarget !== 'note' && <Form.Item name="return_target_id" label={`Select ${returnTarget}`} rules={[{ required: true }]}><Select showSearch filterOption={false} onSearch={onSearchLocations} options={(returnTarget === 'bench' ? benchOptions : returnTarget === 'room' ? roomOptions : stationOptions).map(({ id, name, sku }) => ({ value: id, label: sku ? `${sku} — ${name}` : name }))} loading={loadingOptions} placeholder="Search for a location" /></Form.Item>}
        </div>}
      </div>}
    </Form>
  </FormDialog>
  <FormDialog narrow open={confirmation !== null} title="Confirm status change" description="Review what else this changes." submitLabel="Confirm change" destructive
    onCancel={() => { confirmation?.resolve(false); setConfirmation(null); }}
    onSubmit={() => { confirmation?.resolve(true); setConfirmation(null); }}>
    <p className="tw:text-md">{confirmation?.text}</p>
  </FormDialog>
  </>;
}
