import { useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { DatePicker, Input, Modal, Segmented, Select } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { useUsersRetrieveQuery, type FiveSAnswerRead, type FiveSFixKindEnum } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { toUserOption } from '@/shared/utils/userOption';
import { useRaiseFiveSFixMutation } from '../api';
import { pillarLabel } from '../utils/pillars';

const DEFAULT_DUE_DAYS = 7;

interface RaiseFixModalProps {
  auditId: number;
  answers: readonly FiveSAnswerRead[];
  /** The check the fix comes from; the auditor can still pick another. */
  answerId: number | null;
  numbers: ReadonlyMap<number, number>;
  onClose: () => void;
}

/** Raise a fix (or a red tag for an item that should not be there) from one check, with an owner and a due date. */
export function RaiseFixModal({ auditId, answers, answerId, numbers, onClose }: RaiseFixModalProps) {
  const [raise, state] = useRaiseFiveSFixMutation();
  const [checkId, setCheckId] = useState<number | null>(answerId);
  const [kind, setKind] = useState<FiveSFixKindEnum>('fix');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ownerId, setOwnerId] = useState<number | null>(null);
  const [due, setDue] = useState<Dayjs>(dayjs().add(DEFAULT_DUE_DAYS, 'day'));
  const [search, setSearch] = useState('');
  const users = useUsersRetrieveQuery({ username: search.trim() || undefined, pageSize: 50 });
  const ownerOptions = (users.data?.data ?? []).map(toUserOption);
  const ready = Boolean(checkId && ownerId && title.trim()) && !state.isLoading;

  const save = async () => {
    if (!checkId || !ownerId) return;
    try {
      await raise({
        auditId,
        body: { answer_id: checkId, kind, title: title.trim(), description, owner_id: ownerId, due_date: due.format('YYYY-MM-DD') },
      }).unwrap();
      notify.success(kind === 'red_tag' ? 'Red tag raised' : 'Fix raised', { description: 'The owner has been told.' });
      onClose();
    } catch (error) {
      notify.error('The fix was not raised', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  return (
    <Modal
      open
      width={560}
      title="Raise a fix"
      onCancel={onClose}
      footer={
        <div className="tw:flex tw:justify-end tw:gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!ready} onClick={save}>
            Raise fix
          </Button>
        </div>
      }
    >
      <div className="tw:flex tw:flex-col tw:gap-3 tw:text-sm">
        <Segmented<FiveSFixKindEnum>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'fix', label: 'Fix' },
            { value: 'red_tag', label: 'Red tag' },
          ]}
        />
        <p className="tw:m-0 tw:text-xs tw:text-text-secondary">
          {kind === 'red_tag'
            ? 'For an item that should not be here. Whoever closes it decides: dispose, move, keep or return to its owner.'
            : 'Something to put right, with a photo when it is done.'}
        </p>
        <label className="tw:flex tw:flex-col tw:gap-1">
          Check
          <Select<number | null>
            value={checkId}
            onChange={(value) => setCheckId(value ?? null)}
            showSearch
            optionFilterProp="label"
            options={answers.map((answer) => ({
              value: answer.id,
              label: `${numbers.get(answer.id) ?? ''}. ${pillarLabel(answer.pillar.value)}: ${answer.prompt}`,
            }))}
          />
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1">
          What to do
          <Input value={title} maxLength={160} placeholder="Label the cable drawer" onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1">
          Details (optional)
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <div className="tw:grid tw:gap-3 tw:sm:grid-cols-2">
          <label className="tw:flex tw:flex-col tw:gap-1">
            Owner
            <Select<number | null>
              value={ownerId}
              onChange={(value) => setOwnerId(value ?? null)}
              showSearch
              filterOption={false}
              onSearch={setSearch}
              loading={users.isFetching}
              placeholder="Who fixes it"
              options={ownerOptions.map((option) => ({ value: option.value, label: option.selectedLabel, title: option.title }))}
            />
          </label>
          <label className="tw:flex tw:flex-col tw:gap-1">
            Due
            <DatePicker value={due} allowClear={false} disabledDate={(day) => day.isBefore(dayjs(), 'day')} onChange={(day) => day && setDue(day)} />
          </label>
        </div>
      </div>
    </Modal>
  );
}
