import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Checkbox, Input, InputNumber, Segmented, Select, Switch } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import type { FiveSAutoSourceEnum, FiveSPhotoRuleEnum, FiveSPillarEnum, FiveSTemplateVersionRead } from '@/shared/api/generated/api';
import { confirmAction, getApiErrorMessage, InlineAlert, notify } from '@/shared/notifications';
import { usePublishFiveSTemplateVersionMutation, useRetireFiveSTemplateVersionMutation, useUpdateFiveSTemplateVersionMutation } from '../api';
import {
  HINT_OPTIONS,
  PHOTO_RULE_OPTIONS,
  WEIGHT_OPTIONS,
  emptyCheck,
  moveWithinPillar,
  toEditable,
  toInput,
  type EditableCheck,
} from '../utils/checklist';
import { PILLARS, pillarColor } from '../utils/pillars';

interface Bands {
  good_from: number;
  poor_below: number;
  photo_threshold: number;
  is_overview_photo_required: boolean;
}

const bandsOf = (version: FiveSTemplateVersionRead): Bands => ({
  good_from: version.good_from,
  poor_below: version.poor_below,
  photo_threshold: version.photo_threshold,
  is_overview_photo_required: version.is_overview_photo_required,
});

/**
 * Edit a draft: checks per pillar (what to look at, how much it counts, when a photo is needed, which hint shows
 * next to it), the score bands and the overview photo rule. Saving replaces the draft's checks; publishing makes it
 * the version new audits use.
 */
export function ChecklistDraftEditor({ version }: { version: FiveSTemplateVersionRead }) {
  const [checks, setChecks] = useState<EditableCheck[]>(() => toEditable(version.checks));
  const [bands, setBands] = useState<Bands>(() => bandsOf(version));
  const [save, saving] = useUpdateFiveSTemplateVersionMutation();
  const [publish, publishing] = usePublishFiveSTemplateVersionMutation();
  const [retire] = useRetireFiveSTemplateVersionMutation();

  const body = { ...bands, checks: toInput(checks) };
  const savedBody = { ...bandsOf(version), checks: toInput(toEditable(version.checks)) };
  const dirty = JSON.stringify(body) !== JSON.stringify(savedBody);
  const blank = checks.filter((check) => !check.prompt.trim()).length;
  const bandsInvalid = !(bands.poor_below < bands.good_from);
  const canSave = checks.length > 0 && blank === 0 && !bandsInvalid;
  const busy = saving.isLoading || publishing.isLoading;

  const change = (key: string, patch: Partial<EditableCheck>) =>
    setChecks((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const saveDraft = async () => {
    try {
      await save({ id: version.id, body }).unwrap();
      notify.success('Draft saved');
      return true;
    } catch (error) {
      notify.error('The draft was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
      return false;
    }
  };

  const publishDraft = () =>
    confirmAction({
      title: `Publish version ${version.version}?`,
      description: 'New audits, scheduled ones too, use it from now on. Audits already started keep the checks they began with.',
      confirmText: 'Publish',
      variant: 'warning',
      onConfirm: async () => {
        if (dirty && !(await saveDraft())) return;
        try {
          await publish({ id: version.id }).unwrap();
          notify.success(`Version ${version.version} is live`);
        } catch (error) {
          notify.error('The draft was not published', { description: getApiErrorMessage(error, 'Please try again.') });
        }
      },
    });

  const discard = () =>
    confirmAction({
      title: 'Throw away this draft?',
      description: 'Its checks are deleted. The live version stays as it is.',
      confirmText: 'Throw away',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await retire({ id: version.id }).unwrap();
          notify.success('Draft thrown away');
        } catch (error) {
          notify.error('The draft was not thrown away', { description: getApiErrorMessage(error, 'Please try again.') });
        }
      },
    });

  return (
    <div className="tw:flex tw:flex-col tw:gap-5">
      <div className="tw:flex tw:flex-wrap tw:items-end tw:gap-4 tw:rounded-lg tw:border tw:border-border tw:bg-surface tw:p-4">
        <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          <span className="tw:font-medium">Good from (%)</span>
          <InputNumber min={1} max={100} value={bands.good_from} onChange={(value) => setBands({ ...bands, good_from: Number(value ?? 0) })} />
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          <span className="tw:font-medium">Poor below (%)</span>
          <InputNumber min={0} max={99} value={bands.poor_below} onChange={(value) => setBands({ ...bands, poor_below: Number(value ?? 0) })} />
        </label>
        <label className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          <span className="tw:font-medium">A low score is at or below</span>
          <InputNumber min={0} max={5} value={bands.photo_threshold} onChange={(value) => setBands({ ...bands, photo_threshold: Number(value ?? 0) })} />
        </label>
        <label className="tw:flex tw:items-center tw:gap-2 tw:text-sm">
          <Switch
            checked={bands.is_overview_photo_required}
            onChange={(checked) => setBands({ ...bands, is_overview_photo_required: checked })}
            aria-label="Overview photo required"
          />
          Overview photo required
        </label>
      </div>
      {bandsInvalid && <InlineAlert variant="error" title="Good has to start above poor." />}

      {PILLARS.map((pillar) => {
        const rows = checks.filter((check) => check.pillar === pillar.value);
        return (
          <section key={pillar.value} className="tw:flex tw:flex-col tw:gap-2">
            <div className="tw:flex tw:items-center tw:justify-between">
              <h3 className="tw:flex tw:items-center tw:gap-2 tw:text-md tw:font-semibold">
                <span aria-hidden className="tw:size-3 tw:rounded-full" style={{ background: pillarColor(pillar.value) }} />
                {pillar.label}
                <span className="tw:text-sm tw:font-normal tw:text-text-secondary">{rows.length} checks</span>
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setChecks((all) => [...all, emptyCheck(pillar.value as FiveSPillarEnum)])}>
                <Plus />
                Add check
              </Button>
            </div>
            {rows.map((row, index) => (
              <div key={row.key} className="tw:flex tw:flex-col tw:gap-2 tw:rounded-lg tw:border tw:border-border tw:bg-surface tw:p-3">
                <div className="tw:flex tw:items-start tw:gap-2">
                  <div className="tw:flex tw:flex-1 tw:flex-col tw:gap-2">
                    <Input
                      value={row.prompt}
                      maxLength={255}
                      placeholder="What to check, for example: No unused items on the bench"
                      aria-label={`${pillar.label} check ${index + 1}`}
                      status={row.prompt.trim() ? undefined : 'error'}
                      onChange={(event) => change(row.key, { prompt: event.target.value })}
                    />
                    <Input.TextArea
                      value={row.guidance}
                      maxLength={2000}
                      autoSize={{ minRows: 1, maxRows: 4 }}
                      placeholder="Guidance for the auditor (optional)"
                      onChange={(event) => change(row.key, { guidance: event.target.value })}
                    />
                  </div>
                  <div className="tw:flex tw:gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={index === 0} onClick={() => setChecks((all) => moveWithinPillar(all, row.key, -1))}>
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Move down"
                      disabled={index === rows.length - 1}
                      onClick={() => setChecks((all) => moveWithinPillar(all, row.key, 1))}
                    >
                      <ArrowDown />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Remove check" onClick={() => setChecks((all) => all.filter((check) => check.key !== row.key))}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:text-sm">
                  <span className="tw:flex tw:items-center tw:gap-2">
                    Weight
                    <Segmented<number> size="small" value={row.weight} options={WEIGHT_OPTIONS} onChange={(value) => change(row.key, { weight: value })} />
                  </span>
                  <Select<FiveSPhotoRuleEnum>
                    size="small"
                    className="tw:w-48"
                    value={row.photo_rule}
                    options={PHOTO_RULE_OPTIONS}
                    aria-label="Photo rule"
                    onChange={(value) => change(row.key, { photo_rule: value })}
                  />
                  <Select<FiveSAutoSourceEnum>
                    size="small"
                    className="tw:w-60"
                    value={row.auto_source}
                    options={HINT_OPTIONS}
                    aria-label="Hint shown next to the check"
                    onChange={(value) => change(row.key, { auto_source: value })}
                  />
                  <Checkbox checked={row.is_critical} onChange={(event) => change(row.key, event.target.checked && row.photo_rule === 'never' ? { is_critical: true, photo_rule: 'on_low' } : { is_critical: event.target.checked })}>
                    Safety check (any problem caps the band at needs work)
                  </Checkbox>
                </div>
              </div>
            ))}
          </section>
        );
      })}

      <div className="tw:sticky tw:bottom-0 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:border-t tw:border-border tw:bg-surface tw:py-3">
        <span className="tw:text-sm tw:text-text-secondary">
          {checks.length} checks{blank ? `, ${blank} without text` : ''}
          {dirty ? ' · unsaved changes' : ''}
        </span>
        <div className="tw:flex tw:gap-2">
          <Button variant="ghost" onClick={discard}>
            Throw away draft
          </Button>
          <Button variant="outline" disabled={!dirty || !canSave || busy} onClick={() => void saveDraft()}>
            Save draft
          </Button>
          <Button disabled={!canSave || busy} onClick={publishDraft}>
            Publish
          </Button>
        </div>
      </div>
    </div>
  );
}
