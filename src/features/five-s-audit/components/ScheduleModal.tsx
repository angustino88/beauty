import { useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { DatePicker, InputNumber, Modal, Segmented, Select } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { useUsersRetrieveQuery, type FiveSCadenceEnum, type FiveSScheduleRead, type FiveSTargetTypeEnum } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { toUserOption } from '@/shared/utils/userOption';
import { useCreateFiveSScheduleMutation, useListFiveSTargetOptionsQuery, useListFiveSTemplatesQuery, useUpdateFiveSScheduleMutation } from '../api';

const CADENCE_OPTIONS: { value: FiveSCadenceEnum; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'every_2_weeks', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'every_2_months', label: 'Every 2 months' },
];

interface ScheduleModalProps {
  /** The schedule to change; a new one when null. */
  schedule: FiveSScheduleRead | null;
  onClose: () => void;
}

/** Add or change a schedule: which place, which checklist, how often, how early it appears and who audits in turn. */
export function ScheduleModal({ schedule, onClose }: ScheduleModalProps) {
  const editing = schedule !== null;
  const [create, creating] = useCreateFiveSScheduleMutation();
  const [update, updating] = useUpdateFiveSScheduleMutation();
  const [targetType, setTargetType] = useState<FiveSTargetTypeEnum>(schedule?.target.type ?? 'room');
  const [targetId, setTargetId] = useState<number | undefined>(schedule?.target.id);
  const [targetSearch, setTargetSearch] = useState('');
  const [templateId, setTemplateId] = useState<number | undefined>(schedule?.template.id);
  const [cadence, setCadence] = useState<FiveSCadenceEnum>((schedule?.cadence.value as FiveSCadenceEnum) ?? 'monthly');
  const [date, setDate] = useState<Dayjs>(dayjs(schedule?.next_due_date ?? undefined));
  const [leadDays, setLeadDays] = useState<number>(schedule?.lead_days ?? 2);
  const [rotation, setRotation] = useState<number[]>(schedule?.rotation.map((user) => user.id) ?? []);
  const [userSearch, setUserSearch] = useState('');
  const templates = useListFiveSTemplatesQuery(undefined, { skip: editing });
  const targets = useListFiveSTargetOptionsQuery({ targetType, q: targetSearch }, { skip: editing });
  const users = useUsersRetrieveQuery({ username: userSearch.trim() || undefined, pageSize: 50 });
  const userOptions = [
    ...(schedule?.rotation ?? []).map(toUserOption),
    ...(users.data?.data ?? []).map(toUserOption).filter((option) => !schedule?.rotation.some((user) => user.id === option.value)),
  ];
  const templateOptions = (templates.data ?? [])
    .filter((template) => template.published_version && template.target_types.some((kind) => kind?.value === targetType))
    .map((template) => ({ value: template.id, label: template.name }));
  const busy = creating.isLoading || updating.isLoading;
  const ready = editing || Boolean(targetId && templateId);

  const save = async () => {
    try {
      if (editing) {
        await update({
          id: schedule.id,
          body: { cadence, lead_days: leadDays, rotation_user_ids: rotation, next_due_date: date.format('YYYY-MM-DD') },
        }).unwrap();
        notify.success('Schedule saved');
      } else {
        if (!targetId || !templateId) return;
        await create({
          target_type: targetType,
          target_id: targetId,
          template_id: templateId,
          cadence,
          start_date: date.format('YYYY-MM-DD'),
          lead_days: leadDays,
          rotation_user_ids: rotation,
        }).unwrap();
        notify.success('Schedule added', { description: 'The first audit appears on its own before the due date.' });
      }
      onClose();
    } catch (error) {
      notify.error('The schedule was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  return (
    <Modal
      open
      width={560}
      title={editing ? `Schedule for ${schedule.target.name}` : 'Add a schedule'}
      onCancel={onClose}
      footer={
        <div className="tw:flex tw:justify-end tw:gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!ready || busy} onClick={save}>
            {editing ? 'Save schedule' : 'Add schedule'}
          </Button>
        </div>
      }
    >
      <div className="tw:flex tw:flex-col tw:gap-3 tw:text-sm">
        {!editing && (
          <>
            <Segmented<FiveSTargetTypeEnum>
              value={targetType}
              onChange={(value) => {
                setTargetType(value);
                setTargetId(undefined);
              }}
              options={[
                { value: 'room', label: 'Room' },
                { value: 'station', label: 'Station' },
                { value: 'bench', label: 'Bench' },
              ]}
            />
            <label className="tw:flex tw:flex-col tw:gap-1">
              Place
              <Select<number>
                value={targetId}
                onChange={setTargetId}
                showSearch
                filterOption={false}
                onSearch={setTargetSearch}
                loading={targets.isFetching}
                placeholder="Search by name"
                options={(targets.data ?? []).map((target) => ({ value: target.id, label: target.name }))}
              />
            </label>
            <label className="tw:flex tw:flex-col tw:gap-1">
              Checklist
              <Select<number> value={templateId} onChange={setTemplateId} options={templateOptions} placeholder="Pick a checklist" />
            </label>
          </>
        )}
        <div className="tw:grid tw:gap-3 tw:sm:grid-cols-3">
          <label className="tw:flex tw:flex-col tw:gap-1 tw:sm:col-span-1">
            How often
            <Select<FiveSCadenceEnum> value={cadence} onChange={setCadence} options={CADENCE_OPTIONS} />
          </label>
          <label className="tw:flex tw:flex-col tw:gap-1">
            {editing ? 'Next due' : 'First due'}
            <DatePicker value={date} allowClear={false} onChange={(day) => day && setDate(day)} />
          </label>
          <label className="tw:flex tw:flex-col tw:gap-1">
            Appears (days before)
            <InputNumber<number> min={0} max={30} value={leadDays} onChange={(value) => setLeadDays(value ?? 0)} />
          </label>
        </div>
        <label className="tw:flex tw:flex-col tw:gap-1">
          Auditors in turn
          <Select<number[]>
            mode="multiple"
            value={rotation}
            onChange={(value) => setRotation(value ?? [])}
            showSearch
            filterOption={false}
            onSearch={setUserSearch}
            loading={users.isFetching}
            placeholder="Leave empty for the place's owner"
            options={userOptions.map((option) => ({ value: option.value, label: option.selectedLabel, title: option.title }))}
          />
        </label>
        <p className="tw:m-0 tw:text-xs tw:text-text-secondary">
          Each audit goes to the next person in the list. An audit not walked within 14 days of its due date (the lab default) is cancelled and counted as missed.
        </p>
      </div>
    </Modal>
  );
}
