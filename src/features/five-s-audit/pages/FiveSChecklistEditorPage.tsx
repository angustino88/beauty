import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import { ArrowLeft, CopyPlus } from 'lucide-react';
import { Select, Spin } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import type { FiveSTargetTypeEnum, FiveSTemplateVersionRead, FiveSTemplateVersionSummaryRead } from '@/shared/api/generated/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { confirmAction, getApiErrorMessage, InlineAlert, notify } from '@/shared/notifications';
import type { StatusTone } from '@/shared/status/statusTone';
import { formatDate } from '@/shared/utils/formatDate';
import {
  useCreateFiveSTemplateDraftMutation,
  useGetFiveSTemplateQuery,
  useGetFiveSTemplateVersionByIdQuery,
  useUpdateFiveSTemplateMutation,
} from '../api';
import { ChecklistDraftEditor } from '../components/ChecklistDraftEditor';
import { HINT_OPTIONS, PHOTO_RULE_OPTIONS } from '../utils/checklist';
import { FIVE_S_CHECKLISTS } from '../utils/paths';
import { groupByPillar, pillarColor } from '../utils/pillars';

const VERSION_TONE: Record<string, StatusTone> = { draft: 'info', published: 'success', retired: 'neutral' };
const TARGET_OPTIONS: { value: FiveSTargetTypeEnum; label: string }[] = [
  { value: 'room', label: 'Rooms' },
  { value: 'station', label: 'Stations' },
  { value: 'bench', label: 'Benches' },
];

const optionLabel = (options: { value: string; label: string }[], value: string) => options.find((o) => o.value === value)?.label ?? value;

/** A published or retired version, read only. */
function VersionView({ version }: { version: FiveSTemplateVersionRead }) {
  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <p className="tw:text-sm tw:text-text-secondary">
        Good from {version.good_from}%, poor below {version.poor_below}%. A low score is {version.photo_threshold} or less
        {version.is_overview_photo_required ? '. An overview photo is required.' : '. The overview photo is optional.'}
      </p>
      {groupByPillar(version.checks).map(({ pillar, items }) => (
        <section key={pillar.value} className="tw:flex tw:flex-col tw:gap-2">
          <h3 className="tw:flex tw:items-center tw:gap-2 tw:text-md tw:font-semibold">
            <span aria-hidden className="tw:size-3 tw:rounded-full" style={{ background: pillarColor(pillar.value) }} />
            {pillar.label}
          </h3>
          {items.length === 0 && <p className="tw:text-sm tw:text-text-tertiary">No checks.</p>}
          <ol className="tw:flex tw:flex-col tw:gap-1">
            {items.map((check) => (
              <li key={check.id} className="tw:rounded-md tw:border tw:border-border tw:bg-surface tw:px-3 tw:py-2 tw:text-sm">
                <div className="tw:font-medium">{check.prompt}</div>
                {check.guidance && <div className="tw:whitespace-pre-line tw:text-text-secondary">{check.guidance}</div>}
                <div className="tw:mt-1 tw:text-xs tw:text-text-secondary">
                  Weight ×{check.weight} · {optionLabel(PHOTO_RULE_OPTIONS, check.photo_rule.value)}
                  {check.auto_source.value !== 'none' ? ` · Hint: ${optionLabel(HINT_OPTIONS, check.auto_source.value)}` : ''}
                  {check.is_critical ? ' · Safety' : ''}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function VersionPanel({ summary, canDraft, templateId }: { summary: FiveSTemplateVersionSummaryRead; canDraft: boolean; templateId: number }) {
  const { data: version, isFetching, error } = useGetFiveSTemplateVersionByIdQuery(summary.id);
  const [createDraft, creating] = useCreateFiveSTemplateDraftMutation();
  if (error) return <InlineAlert variant="error" title={getApiErrorMessage(error, 'This version could not be loaded.')} />;
  if (!version || (isFetching && version.id !== summary.id)) return <Spin />;
  if (version.status.value === 'draft') return <ChecklistDraftEditor key={version.id} version={version} />;
  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      {canDraft && (
        <div>
          <Button
            variant="outline"
            disabled={creating.isLoading}
            onClick={async () => {
              try {
                await createDraft(templateId).unwrap();
                notify.success('Draft ready', { description: 'It starts as a copy of the latest version.' });
              } catch (draftError) {
                notify.error('No draft was made', { description: getApiErrorMessage(draftError, 'Please try again.') });
              }
            }}
          >
            <CopyPlus />
            Edit in a new draft
          </Button>
        </div>
      )}
      <VersionView version={version} />
    </div>
  );
}

/** One checklist: its places, versions, and the draft being edited (or the live version, read only). */
export default function FiveSChecklistEditorPage() {
  const templateId = Number(useParams().templateId);
  const { data: template, error } = useGetFiveSTemplateQuery(Number.isFinite(templateId) ? templateId : skipToken);
  const [update, updating] = useUpdateFiveSTemplateMutation();
  const [picked, setPicked] = useState<number | null>(null);

  if (error) return <InlineAlert variant="error" title={getApiErrorMessage(error, 'This checklist could not be loaded.')} />;
  if (!template) return <Spin />;

  const versions = template.versions;
  const draft = versions.find((v) => v.status.value === 'draft');
  const live = versions.find((v) => v.status.value === 'published');
  const selected = versions.find((v) => v.id === picked) ?? draft ?? live ?? versions[0];
  const targets = template.target_types.map((kind) => kind?.value).filter(Boolean) as FiveSTargetTypeEnum[];

  const patch = async (body: Parameters<typeof update>[0]['body'], done: string) => {
    try {
      await update({ id: template.id, body }).unwrap();
      notify.success(done);
    } catch (patchError) {
      notify.error('The checklist was not changed', { description: getApiErrorMessage(patchError, 'Please try again.') });
    }
  };

  const toggle = () =>
    template.is_active
      ? confirmAction({
          title: `Switch off ${template.name}?`,
          description: 'No new audit can start from it. Audits already started finish as usual.',
          confirmText: 'Switch off',
          variant: 'warning',
          onConfirm: () => patch({ is_active: false }, 'Checklist switched off'),
        })
      : void patch({ is_active: true }, 'Checklist switched on');

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <PageHeader
        title={
          <span className="tw:inline-flex tw:items-center tw:gap-3">
            <Link to={FIVE_S_CHECKLISTS} aria-label="Back to checklists" className="tw:inline-flex tw:text-text-secondary">
              <ArrowLeft />
            </Link>
            {template.name}
          </span>
        }
        description={template.description || `Code ${template.code}`}
        controls={
          <Button variant="outline" disabled={updating.isLoading} onClick={toggle}>
            {template.is_active ? 'Switch off' : 'Switch on'}
          </Button>
        }
      />
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:text-sm">
        <span className="tw:font-medium">Audits</span>
        <Select<FiveSTargetTypeEnum[]>
          mode="multiple"
          className="tw:min-w-64"
          value={targets}
          options={TARGET_OPTIONS}
          aria-label="Places this checklist audits"
          onChange={(value) => {
            if (value && value.length) void patch({ target_types: value }, 'Places saved');
          }}
        />
        {!template.is_active && <StatusBadge tone="neutral" label="Switched off" fit />}
      </div>
      <div className="tw:flex tw:flex-wrap tw:gap-2" role="tablist" aria-label="Versions">
        {versions.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={v.id === selected?.id}
            onClick={() => setPicked(v.id)}
            className={`tw:flex tw:items-center tw:gap-2 tw:rounded-md tw:border tw:px-3 tw:py-1.5 tw:text-sm ${
              v.id === selected?.id ? 'tw:border-primary tw:bg-primary-bg' : 'tw:border-border tw:bg-surface'
            }`}
          >
            <span className="tw:font-medium">v{v.version}</span>
            <StatusBadge tone={VERSION_TONE[v.status.value] ?? 'neutral'} label={v.status.label} fit />
            <span className="tw:text-text-secondary tw:tabular-nums">
              {v.check_count} checks{v.published_at ? ` · ${formatDate(v.published_at)}` : ''}
            </span>
          </button>
        ))}
      </div>
      {selected ? (
        <VersionPanel key={selected.id} summary={selected} templateId={template.id} canDraft={!draft && (selected.status.value === 'published' || !live)} />
      ) : (
        <p className="tw:text-sm tw:text-text-tertiary">No versions.</p>
      )}
    </div>
  );
}
