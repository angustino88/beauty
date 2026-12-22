import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input, Modal, Select } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSTargetTypeEnum } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useCreateFiveSTemplateMutation } from '../api';
import { checklistPath } from '../utils/paths';

const TARGET_OPTIONS: { value: FiveSTargetTypeEnum; label: string }[] = [
  { value: 'room', label: 'Rooms' },
  { value: 'station', label: 'Stations' },
  { value: 'bench', label: 'Benches' },
];

/** A code from the name: lowercase letters, digits and hyphens. */
function codeFrom(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/** A new checklist: its name, a stable code and which places it audits. It opens as an empty draft. */
export function CreateChecklistModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [create, creating] = useCreateFiveSTemplateMutation();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeTouched, setCodeTouched] = useState(false);
  const [targets, setTargets] = useState<FiveSTargetTypeEnum[]>(['room']);
  const shownCode = codeTouched ? code : codeFrom(name);
  const ready = name.trim().length > 0 && shownCode.length >= 2 && targets.length > 0;

  const save = async () => {
    try {
      const template = await create({ name: name.trim(), code: shownCode, target_types: targets }).unwrap();
      notify.success('Checklist added', { description: 'Add its checks, then publish it.' });
      navigate(checklistPath(template.id));
    } catch (error) {
      notify.error('The checklist was not added', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  return (
    <Modal
      open
      width={480}
      title="Add checklist"
      onCancel={onClose}
      footer={
        <div className="tw:flex tw:justify-end tw:gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!ready || creating.isLoading} onClick={() => void save()}>
            Add checklist
          </Button>
        </div>
      }
    >
      <div className="tw:flex tw:flex-col tw:gap-4">
        <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          <span className="tw:font-medium">Name</span>
          <Input value={name} maxLength={120} placeholder="Cleanroom benches" onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          <span className="tw:font-medium">Code</span>
          <Input
            value={shownCode}
            maxLength={64}
            onChange={(event) => {
              setCodeTouched(true);
              setCode(event.target.value.toLowerCase());
            }}
          />
          <span className="tw:text-xs tw:text-text-secondary">Lowercase letters, digits and hyphens. It can't change later.</span>
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          <span className="tw:font-medium">Audits these places</span>
          <Select<FiveSTargetTypeEnum[]>
            mode="multiple"
            value={targets}
            options={TARGET_OPTIONS}
            onChange={(value) => setTargets(value ?? [])}
          />
        </label>
      </div>
    </Modal>
  );
}
