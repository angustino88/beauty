import { useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { DatePicker, Input } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSFixDetailRead } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useUpdateFiveSFixMutation } from '../api';
import { FixOwnerSelect } from './FixOwnerSelect';

/** Change what an open fix says, who owns it or when it is due. A new owner is told by the server. */
export function FixEditForm({ fix, onClose }: { fix: FiveSFixDetailRead; onClose: () => void }) {
  const [update, saving] = useUpdateFiveSFixMutation();
  const [title, setTitle] = useState(fix.title);
  const [description, setDescription] = useState(fix.description);
  const [ownerId, setOwnerId] = useState<number | null>(fix.owner.id);
  const [due, setDue] = useState<Dayjs>(dayjs(fix.due_date));

  const save = async () => {
    if (!ownerId) return;
    try {
      await update({
        id: fix.id,
        body: { title: title.trim(), description, owner_id: ownerId, due_date: due.format('YYYY-MM-DD') },
      }).unwrap();
      notify.success('Fix saved', { description: ownerId === fix.owner.id ? undefined : 'The new owner has been told.' });
      onClose();
    } catch (error) {
      notify.error('The fix was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  return (
    <section className="tw:flex tw:flex-col tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:p-3">
      <label className="tw:flex tw:flex-col tw:gap-1">
        What to do
        <Input value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label className="tw:flex tw:flex-col tw:gap-1">
        Details (optional)
        <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} />
      </label>
      <div className="tw:grid tw:gap-3 tw:sm:grid-cols-2">
        <label className="tw:flex tw:flex-col tw:gap-1">
          Owner
          <FixOwnerSelect value={ownerId} current={fix.owner} onChange={setOwnerId} />
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1">
          Due
          <DatePicker value={due} allowClear={false} disabledDate={(day) => day.isBefore(dayjs(), 'day')} onChange={(day) => day && setDue(day)} />
        </label>
      </div>
      <div className="tw:flex tw:gap-2">
        <Button disabled={saving.isLoading || !title.trim() || !ownerId} onClick={save}>
          Save fix
        </Button>
        <Button variant="outline" onClick={onClose}>
          Back
        </Button>
      </div>
    </section>
  );
}
