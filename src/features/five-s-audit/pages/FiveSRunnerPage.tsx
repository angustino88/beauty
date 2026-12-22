import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, Wrench } from 'lucide-react';
import { Input, Segmented } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import type { FiveSAnswerRead, FiveSPhotoRead, FiveSPhotoUploadKindEnum } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import { AuditHeaderControls } from '../components/AuditHeaderControls';
import { AuditPageState } from '../components/AuditPageState';
import { AuditStatusBadge } from '../components/FiveSBadges';
import { CheckHint } from '../components/CheckHint';
import { ReferencePhotoPanel } from '../components/ReferencePhotoPanel';
import { PhotoDialog } from '../components/PhotoDialog';
import { PhotoThumb } from '../components/PhotoThumb';
import { RaiseFixModal } from '../components/RaiseFixModal';
import { ScheduledAuditStart } from '../components/ScheduledAuditStart';
import { ScoreButtons } from '../components/ScoreButtons';
import { SentBackAlert } from '../components/SentBackAlert';
import { SubmitBar } from '../components/SubmitBar';
import { WalkDateField } from '../components/WalkDateField';
import { useAuditActions } from '../hooks/useAuditActions';
import { useAuditFromRoute } from '../hooks/useAuditFromRoute';
import { useDraft } from '../hooks/useDraft';
import { usePhotoUploads, type UploadItem } from '../hooks/usePhotoUploads';
import { checkNumbers, groupByPillar, pillarColor, PILLARS } from '../utils/pillars';
import { auditPath, FIVE_S_HOME } from '../utils/paths';
import { firstProblem } from '../utils/submitBlockers';
import { auditSubtitle, targetTypeLabel } from '../utils/targets';

const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';

function AddPhotoButton({ label, disabled, onFiles }: { label: string; disabled?: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant="outline" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
        <Camera />
        {label}
      </Button>
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        capture="environment"
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files?.length) onFiles(Array.from(event.target.files));
          event.target.value = '';
        }}
      />
    </>
  );
}

interface CheckCardProps {
  answer: FiveSAnswerRead;
  number: number;
  photos: readonly FiveSPhotoRead[];
  uploading: number;
  photoThreshold: number;
  editable: boolean;
  needsPhoto: boolean;
  /** Submit was pressed and this check has no score yet. */
  missing: boolean;
  onScore: (score: number) => void;
  onNotApplicable: () => void;
  onRemark: (remark: string) => void;
  onFiles: (files: File[]) => void;
  onOpenPhoto: (photo: FiveSPhotoRead) => void;
  fixCount: number;
  onRaiseFix?: () => void;
}

function CheckCard({ answer, number, photos, uploading, photoThreshold, editable, needsPhoto, missing, onScore, onNotApplicable, onRemark, onFiles, onOpenPhoto, fixCount, onRaiseFix }: CheckCardProps) {
  const [remark, setRemark] = useDraft(answer.remark);
  return (
    <article id={`check-${answer.id}`} className={cn('tw:flex tw:flex-col tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:bg-card tw:p-4', needsPhoto || missing ? 'tw:border-warning-border' : 'tw:border-border')}>
      <header className="tw:flex tw:gap-3">
        <span className="tw:text-sm tw:font-semibold tw:tabular-nums tw:text-text-secondary">{number}</span>
        <div className="tw:flex-1">
          <h3 className="tw:m-0 tw:text-md tw:font-medium">
            {answer.prompt}
            {answer.is_critical && <span className="tw:ml-2 tw:text-xs tw:font-normal tw:text-danger-fg">Safety</span>}
          </h3>
          {answer.guidance && <p className="tw:whitespace-pre-line tw:m-0 tw:mt-1 tw:text-sm tw:text-text-secondary">{answer.guidance}</p>}
          <CheckHint hint={answer.hint} hintScore={answer.hint_score} />
        </div>
      </header>
      <ScoreButtons score={answer.score} notApplicable={answer.is_not_applicable} disabled={!editable} photoRule={answer.photo_rule.value} photoThreshold={photoThreshold} onScore={onScore} onNotApplicable={onNotApplicable} />
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        {photos.map((photo) => (
          <PhotoThumb key={photo.id} photo={photo} size={64} showTime={false} onClick={() => onOpenPhoto(photo)} />
        ))}
        <AddPhotoButton label="Add photo" disabled={!editable} onFiles={onFiles} />
        {uploading > 0 && <span className="tw:text-xs tw:text-text-secondary">Uploading {uploading}…</span>}
        {needsPhoto && <span className="tw:text-xs tw:text-warning-fg">This score needs a photo</span>}
        {missing && <span className="tw:text-xs tw:text-warning-fg">Not scored yet</span>}
        <span className="tw:flex-1" />
        {fixCount > 0 && <span className="tw:text-xs tw:text-text-secondary">{fixCount} {fixCount === 1 ? 'fix' : 'fixes'}</span>}
        {onRaiseFix && (
          <Button variant="ghost" size="sm" onClick={onRaiseFix}>
            <Wrench />
            Add fix
          </Button>
        )}
      </div>
      <Input.TextArea
        aria-label={`Remark for check ${number}`}
        placeholder="Remark (what was found, where)"
        autoSize={{ minRows: 1, maxRows: 4 }}
        maxLength={500}
        value={remark}
        disabled={!editable}
        onChange={(event) => setRemark(event.target.value)}
        onBlur={() => remark !== answer.remark && onRemark(remark)}
      />
    </article>
  );
}

/**
 * Direct entry (decision D1): the auditor walks with a company tablet or laptop and scores each check on the spot,
 * one pillar at a time, taking photos into the check they belong to.
 */
export default function FiveSRunnerPage() {
  const navigate = useNavigate();
  const { audit, isLoading, error } = useAuditFromRoute();
  const actions = useAuditActions(audit);
  const uploads = usePhotoUploads(audit?.id);
  const [pillar, setPillar] = useState<string>(PILLARS[0].value);
  const [openPhoto, setOpenPhoto] = useState<FiveSPhotoRead | null>(null);
  const [fixFor, setFixFor] = useState<number | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  const startedWalkDate = useRef(false);

  const groups = useMemo(() => groupByPillar(audit?.answers ?? []), [audit]);
  const numbers = useMemo(() => checkNumbers(audit?.answers ?? []), [audit]);

  // Direct entry happens on the walk itself, so the walk date is today unless someone already set it. A paper sheet
  // is entered later: its walk date is only ever typed.
  useEffect(() => {
    if (audit && audit.capabilities.can_enter && audit.entry_mode.value === 'live' && !audit.conducted_date && !startedWalkDate.current) {
      startedWalkDate.current = true;
      void actions.setWalkDate(dayjs().format('YYYY-MM-DD'));
    }
  }, [audit, actions]);

  if (!audit) return <AuditPageState isLoading={isLoading} error={error} />;
  if (audit.status.value !== 'in_progress' && audit.status.value !== 'scheduled') return <Navigate to={auditPath(audit.id, 'report')} replace />;

  if (audit.status.value === 'scheduled') {
    return (
      <div className="tw:flex tw:flex-col tw:gap-4">
        <PageHeader
          title={
            <span className="tw:inline-flex tw:items-center tw:gap-3">
              <Link to={FIVE_S_HOME} aria-label="Back to 5S audit" className="tw:inline-flex tw:text-text-secondary">
                <ArrowLeft />
              </Link>
              {audit.target.name}
              <AuditStatusBadge status={audit.status} fit />
            </span>
          }
          description={auditSubtitle(audit)}
        />
        <ScheduledAuditStart audit={audit} />
      </div>
    );
  }

  const editable = audit.capabilities.can_enter;
  const needPhoto = new Set(actions.blockers?.needPhoto ?? []);
  const unanswered = new Set(actions.blockers?.unanswered ?? []);
  const pillarIndex = groups.findIndex((g) => g.pillar.value === pillar);
  const current = groups[pillarIndex];
  const overview = audit.photos.filter((p) => p.kind.value === 'overview');
  const uploadingFor = (answerId: number) => uploads.items.filter((item: UploadItem) => item.answerId === answerId && item.state !== 'failed').length;
  const addFiles = (files: File[], options: { kind?: FiveSPhotoUploadKindEnum; answerId?: number | null }) => uploads.add(files, options);

  const goToProblem = () => {
    setShowProblems(true);
    const id = actions.blockers && firstProblem(audit.answers.map((answer) => answer.id), actions.blockers);
    const answer = audit.answers.find((a) => a.id === id);
    if (!answer) return;
    setPillar(answer.pillar.value);
    // The card is on the page only once its pillar is shown.
    requestAnimationFrame(() => document.getElementById(`check-${answer.id}`)?.scrollIntoView({ block: 'center' }));
  };

  const submit = async () => {
    const result = await actions.submitAudit();
    if (result) navigate(auditPath(audit.id, 'report'));
  };

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <PageHeader
        title={
          <span className="tw:inline-flex tw:items-center tw:gap-3">
            <Link to={FIVE_S_HOME} aria-label="Back to 5S audit" className="tw:inline-flex tw:text-text-secondary">
              <ArrowLeft />
            </Link>
            {audit.target.name}
            <AuditStatusBadge status={audit.status} fit />
          </span>
        }
        description={auditSubtitle(audit)}
        controls={<AuditHeaderControls audit={audit} />}
      />
      <SentBackAlert audit={audit} />
      <WalkDateField value={audit.conducted_date} disabled={!editable} invalid={showProblems && !audit.conducted_date} onChange={(date) => void actions.setWalkDate(date)} />

      <section className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-surface-muted tw:p-3">
        <div className="tw:flex-1 tw:text-sm">
          <div className="tw:font-medium">Overview photo</div>
          <div className="tw:text-text-secondary">One photo of the whole {targetTypeLabel(audit.target.type).toLowerCase()} from the door{audit.template_rules.is_overview_photo_required ? '.' : ' (optional).'}</div>
        </div>
        {overview.map((photo) => (
          <PhotoThumb key={photo.id} photo={photo} size={64} showTime={false} onClick={() => setOpenPhoto(photo)} />
        ))}
        <AddPhotoButton label={overview.length ? 'Add another' : 'Take overview'} disabled={!editable} onFiles={(files) => addFiles(files, { kind: 'overview' })} />
      </section>

      <ReferencePhotoPanel audit={audit} />

      <Segmented<string>
        value={pillar}
        onChange={setPillar}
        block
        options={groups.map(({ pillar: p, items }) => {
          const open = items.filter((a) => unanswered.has(a.id) || needPhoto.has(a.id)).length;
          return {
            value: p.value,
            label: (
              <span className="tw:inline-flex tw:items-center tw:gap-1.5">
                <span className="tw:inline-block tw:size-2 tw:rounded-full" style={{ background: pillarColor(p.value) }} aria-hidden="true" />
                {p.label}
                <span className="tw:text-xs tw:text-text-secondary">{open ? `${open} left` : 'done'}</span>
              </span>
            ),
          };
        })}
      />

      <div className="tw:flex tw:flex-col tw:gap-3">
        {current?.items.map((answer) => (
          <CheckCard
            key={answer.id}
            answer={answer}
            number={numbers.get(answer.id) ?? 0}
            photos={audit.photos.filter((p) => p.answer_id === answer.id && p.kind.value !== 'after')}
            uploading={uploadingFor(answer.id)}
            photoThreshold={audit.template_rules.photo_threshold}
            editable={editable}
            needsPhoto={needPhoto.has(answer.id)}
            missing={showProblems && unanswered.has(answer.id)}
            onScore={(score) => void actions.save(answer, { score, isNotApplicable: false })}
            onNotApplicable={() => void actions.save(answer, { isNotApplicable: !answer.is_not_applicable, score: null })}
            onRemark={(remark) => void actions.save(answer, { remark })}
            onFiles={(files) => addFiles(files, { kind: 'general', answerId: answer.id })}
            onOpenPhoto={setOpenPhoto}
            fixCount={audit.fixes.filter((fix) => fix.answer_id === answer.id).length}
            onRaiseFix={audit.capabilities.can_raise_fix ? () => setFixFor(answer.id) : undefined}
          />
        ))}
      </div>

      <div className="tw:flex tw:justify-between">
        <Button variant="outline" disabled={pillarIndex <= 0} onClick={() => setPillar(groups[pillarIndex - 1].pillar.value)}>
          <ChevronLeft />
          {pillarIndex > 0 ? groups[pillarIndex - 1].pillar.label : 'Previous'}
        </Button>
        <Button variant="outline" disabled={pillarIndex >= groups.length - 1} onClick={() => setPillar(groups[pillarIndex + 1].pillar.value)}>
          {pillarIndex < groups.length - 1 ? groups[pillarIndex + 1].pillar.label : 'Next'}
          <ChevronRight />
        </Button>
      </div>

      <SubmitBar
        blockers={actions.blockers}
        preview={actions.preview}
        submitting={actions.submitting}
        canSubmit={editable}
        uploads={uploads.items}
        onRetryUpload={uploads.retry}
        onDismissUpload={uploads.dismiss}
        onSubmit={submit}
        onShowProblems={goToProblem}
      />
      <PhotoDialog photo={openPhoto ? (audit.photos.find((p) => p.id === openPhoto.id) ?? null) : null} answers={audit.answers} editable={editable} onClose={() => setOpenPhoto(null)} />
      {fixFor !== null && <RaiseFixModal auditId={audit.id} answers={audit.answers} answerId={fixFor} numbers={numbers} onClose={() => setFixFor(null)} />}
    </div>
  );
}
