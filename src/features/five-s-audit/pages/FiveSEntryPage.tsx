import { useCallback, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Wrench } from 'lucide-react';
import { Input } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import type { FiveSAnswerRead, FiveSPhotoRead } from '@/shared/api/generated/api';
import { notify } from '@/shared/notifications';
import { cn } from '@/shared/lib/utils';
import { AuditHeaderControls } from '../components/AuditHeaderControls';
import { AuditPageState } from '../components/AuditPageState';
import { AuditStatusBadge } from '../components/FiveSBadges';
import { CheckHint } from '../components/CheckHint';
import { PhotoDialog } from '../components/PhotoDialog';
import { PhotoThumb } from '../components/PhotoThumb';
import { RaiseFixModal } from '../components/RaiseFixModal';
import { PHOTO_DRAG_TYPE, PhotoTray } from '../components/PhotoTray';
import { SentBackAlert } from '../components/SentBackAlert';
import { SubmitBar } from '../components/SubmitBar';
import { WalkDateField } from '../components/WalkDateField';
import { useAuditActions } from '../hooks/useAuditActions';
import { useAuditFromRoute } from '../hooks/useAuditFromRoute';
import { useDraft } from '../hooks/useDraft';
import { usePhotoUploads } from '../hooks/usePhotoUploads';
import { entryKeyAction } from '../utils/keyboardEntry';
import { formatPhotoNumbers, parsePhotoNumbers } from '../utils/photoNumbers';
import { checkNumbers, groupByPillar, pillarColor } from '../utils/pillars';
import { firstProblem, photoNeeded } from '../utils/submitBlockers';
import { auditPath, FIVE_S_HOME } from '../utils/paths';
import { auditSubtitle } from '../utils/targets';

/** The overview belongs to the whole place; moving it onto a check would leave the audit without one. */
function warnOverview(photo: FiveSPhotoRead) {
  notify.warning(`P${photo.sequence} is the overview photo`, { description: 'Open it and choose "A check" to use it for a check.' });
}

function scoreText(answer: FiveSAnswerRead) {
  if (answer.is_not_applicable) return 'N/A';
  return answer.score === null ? '' : String(answer.score);
}

interface EntryRowProps {
  answer: FiveSAnswerRead;
  number: number;
  photos: readonly FiveSPhotoRead[];
  photoThreshold: number;
  editable: boolean;
  missing: boolean;
  needsPhoto: boolean;
  registerScore: (id: number, element: HTMLInputElement | null) => void;
  onScoreKey: (answer: FiveSAnswerRead, event: KeyboardEvent<HTMLInputElement>) => void;
  onPhotoNumbers: (answer: FiveSAnswerRead, text: string) => void;
  onRemark: (answer: FiveSAnswerRead, remark: string) => void;
  onDropPhoto: (answer: FiveSAnswerRead, photoId: number) => void;
  onOpenPhoto: (photo: FiveSPhotoRead) => void;
  fixCount: number;
  onRaiseFix?: (answer: FiveSAnswerRead) => void;
}

/** One check on the paper entry table: score typed from the sheet, the P-numbers written next to it, the remark. */
function EntryRow({ answer, number, photos, photoThreshold, editable, missing, needsPhoto, registerScore, onScoreKey, onPhotoNumbers, onRemark, onDropPhoto, onOpenPhoto, fixCount, onRaiseFix }: EntryRowProps) {
  const numbers = formatPhotoNumbers(photos.map((p) => p.sequence).filter((n): n is number => n !== null));
  const [photoText, setPhotoText] = useDraft(numbers);
  const [remark, setRemark] = useDraft(answer.remark);
  const [over, setOver] = useState(false);
  const low = !answer.is_not_applicable && answer.score !== null && answer.score <= photoThreshold;

  return (
    <tr
      onDragOver={(event) => {
        if (editable && event.dataTransfer.types.includes(PHOTO_DRAG_TYPE)) {
          event.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event: DragEvent) => {
        setOver(false);
        const id = event.dataTransfer.getData(PHOTO_DRAG_TYPE);
        if (id) {
          event.preventDefault();
          onDropPhoto(answer, Number(id));
        }
      }}
      className={cn('tw:border-0 tw:border-b tw:border-solid tw:border-border tw:align-top', over && 'tw:bg-primary-bg')}
    >
      <td className="tw:w-10 tw:py-2 tw:pr-2 tw:text-right tw:text-sm tw:tabular-nums tw:text-text-secondary">{number}</td>
      <td className="tw:py-2 tw:pr-3">
        <div className="tw:text-sm tw:font-medium">
          {answer.prompt}
          {answer.is_critical && <span className="tw:ml-2 tw:text-xs tw:font-normal tw:text-danger-fg">Critical</span>}
        </div>
        {answer.guidance && <div className="tw:mt-0.5 tw:text-xs tw:text-text-secondary">{answer.guidance}</div>}
        <CheckHint hint={answer.hint} hintScore={answer.hint_score} compact />
      </td>
      <td className="tw:w-20 tw:py-2 tw:pr-3">
        <input
          ref={(element) => registerScore(answer.id, element)}
          aria-label={`Score for check ${number}`}
          readOnly
          disabled={!editable}
          value={scoreText(answer)}
          onKeyDown={(event) => onScoreKey(answer, event)}
          placeholder="–"
          className={cn(
            'ui-field tw:h-control-md tw:w-16 tw:text-center tw:text-md tw:font-semibold tw:tabular-nums tw:caret-transparent',
            missing && 'ui-error',
            low && 'tw:text-warning-fg',
          )}
        />
      </td>
      <td className="tw:w-48 tw:py-2 tw:pr-3">
        <Input
          aria-label={`Photo numbers for check ${number}`}
          size="small"
          value={photoText}
          disabled={!editable}
          placeholder={needsPhoto ? 'Needs a photo, e.g. P3' : 'P-numbers'}
          status={needsPhoto ? 'error' : undefined}
          onChange={(event) => setPhotoText(event.target.value)}
          onBlur={() => photoText !== numbers && onPhotoNumbers(answer, photoText)}
          onPressEnter={() => photoText !== numbers && onPhotoNumbers(answer, photoText)}
        />
        {photos.length > 0 && (
          <div className="tw:mt-1.5 tw:flex tw:flex-wrap tw:gap-1">
            {photos.map((photo) => (
              <PhotoThumb key={photo.id} photo={photo} size={48} showTime={false} draggable={editable} onClick={() => onOpenPhoto(photo)} />
            ))}
          </div>
        )}
      </td>
      <td className="tw:py-2">
        <Input.TextArea
          aria-label={`Remark for check ${number}`}
          autoSize={{ minRows: 1, maxRows: 4 }}
          value={remark}
          maxLength={500}
          disabled={!editable}
          onChange={(event) => setRemark(event.target.value)}
          onBlur={() => remark !== answer.remark && onRemark(answer, remark)}
        />
        {(onRaiseFix || fixCount > 0) && (
          <div className="tw:mt-1 tw:flex tw:items-center tw:gap-2">
            {onRaiseFix && (
              <Button variant="ghost" size="sm" onClick={() => onRaiseFix(answer)}>
                <Wrench />
                Add fix
              </Button>
            )}
            {fixCount > 0 && <span className="tw:text-xs tw:text-text-secondary">{fixCount} {fixCount === 1 ? 'fix' : 'fixes'}</span>}
          </div>
        )}
      </td>
    </tr>
  );
}

/**
 * Paper entry (decision D1): the auditor walked with the printed sheet and a camera, and now types the scores,
 * drops the photos and matches them to checks by the P-numbers written on the sheet. Keyboard first: 0-5 or N,
 * then Enter moves to the next check.
 */
export default function FiveSEntryPage() {
  const navigate = useNavigate();
  const { audit, isLoading, error } = useAuditFromRoute();
  const actions = useAuditActions(audit);
  const uploads = usePhotoUploads(audit?.id);
  const [openPhoto, setOpenPhoto] = useState<FiveSPhotoRead | null>(null);
  const scoreInputs = useRef(new Map<number, HTMLInputElement>());
  const [showProblems, setShowProblems] = useState(false);
  const [fixFor, setFixFor] = useState<number | null>(null);

  const answers = useMemo(() => audit?.answers ?? [], [audit]);
  const numbers = useMemo(() => checkNumbers(answers), [answers]);
  const photosByAnswer = useMemo(() => {
    const map = new Map<number, FiveSPhotoRead[]>();
    for (const photo of audit?.photos ?? []) {
      if (photo.answer_id === null || photo.kind.value === 'after') continue;
      map.set(photo.answer_id, [...(map.get(photo.answer_id) ?? []), photo]);
    }
    return map;
  }, [audit]);

  const registerScore = useCallback((id: number, element: HTMLInputElement | null) => {
    if (element) scoreInputs.current.set(id, element);
    else scoreInputs.current.delete(id);
  }, []);

  const focusNeighbour = (answer: FiveSAnswerRead, step: 1 | -1) => {
    const index = answers.findIndex((a) => a.id === answer.id);
    const next = answers[index + step];
    if (next) scoreInputs.current.get(next.id)?.focus();
  };

  const onScoreKey = (answer: FiveSAnswerRead, event: KeyboardEvent<HTMLInputElement>) => {
    const action = entryKeyAction(event.key, event.shiftKey);
    if (action.kind === 'none') return;
    event.preventDefault();
    if (action.kind === 'score') {
      void actions.save(answer, { score: action.score, isNotApplicable: false });
      focusNeighbour(answer, 1);
    } else if (action.kind === 'not_applicable') {
      void actions.save(answer, { isNotApplicable: true });
      focusNeighbour(answer, 1);
    } else if (action.kind === 'clear') {
      void actions.save(answer, { score: null, isNotApplicable: false });
    } else {
      focusNeighbour(answer, action.kind === 'next' ? 1 : -1);
    }
  };

  const onPhotoNumbers = async (answer: FiveSAnswerRead, text: string) => {
    if (!audit) return;
    const wanted = parsePhotoNumbers(text);
    const bySequence = new Map(audit.photos.filter((p) => p.sequence !== null).map((p) => [p.sequence!, p]));
    const unknown = wanted.filter((n) => !bySequence.has(n));
    if (unknown.length) notify.warning(`No photo ${formatPhotoNumbers(unknown)} yet`, { description: 'Drop the photos first, or check the number on the sheet.' });
    const known = wanted.filter((n) => bySequence.has(n)).map((n) => bySequence.get(n)!);
    for (const photo of known) if (photo.kind.value === 'overview') warnOverview(photo);
    const keep = new Set(known.filter((photo) => photo.kind.value !== 'overview').map((photo) => photo.id));
    const current = photosByAnswer.get(answer.id) ?? [];
    const moves: { photoId: number; answerId: number | null }[] = current.filter((photo) => !keep.has(photo.id)).map((photo) => ({ photoId: photo.id, answerId: null }));
    for (const id of keep) {
      const photo = audit.photos.find((p) => p.id === id)!;
      if (photo.answer_id !== answer.id) {
        if (photo.answer_id !== null) notify.info(`P${photo.sequence} moved to check ${numbers.get(answer.id)}`);
        moves.push({ photoId: id, answerId: answer.id });
      }
    }
    await actions.assignPhotos(moves);
  };

  const onDropPhoto = (answer: FiveSAnswerRead, photoId: number) => {
    const photo = audit?.photos.find((p) => p.id === photoId);
    if (photo?.kind.value === 'overview') warnOverview(photo);
    else if (photo) void actions.assignPhotos([{ photoId, answerId: answer.id }]);
  };

  if (!audit) return <AuditPageState isLoading={isLoading} error={error} />;
  if (audit.status.value === 'scheduled') return <Navigate to={auditPath(audit.id)} replace />;
  if (audit.status.value !== 'in_progress') return <Navigate to={auditPath(audit.id, 'report')} replace />;

  const editable = audit.capabilities.can_enter;
  const unanswered = new Set(actions.blockers?.unanswered ?? []);
  const needPhoto = new Set(actions.blockers?.needPhoto ?? []);
  const goToProblem = () => {
    setShowProblems(true);
    const id = actions.blockers && firstProblem(answers.map((answer) => answer.id), actions.blockers);
    if (id) scoreInputs.current.get(id)?.focus();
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
        description={auditSubtitle(audit, `Sheet ${audit.code}`)}
        controls={<AuditHeaderControls audit={audit} />}
      />
      <SentBackAlert audit={audit} />

      <div className="tw:flex tw:flex-wrap tw:items-end tw:gap-4">
        <WalkDateField value={audit.conducted_date} disabled={!editable} invalid={showProblems && !audit.conducted_date} onChange={(date) => void actions.setWalkDate(date)} />
        <p className="tw:m-0 tw:max-w-xl tw:text-xs tw:text-text-secondary">
          Click a score box and type 0 to 5, or N for not applicable. Enter moves to the next check. Type the P-numbers you wrote on the sheet, or drag a photo onto its check.
        </p>
      </div>

      <div className="tw:grid tw:items-start tw:gap-6 tw:lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="tw:overflow-x-auto">
          {groupByPillar(answers).map(({ pillar, items }) =>
            items.length ? (
              <section key={pillar.value} className="tw:mb-6">
                <h2 className="tw:m-0 tw:mb-2 tw:flex tw:items-center tw:gap-2 tw:text-md tw:font-semibold">
                  <span className="tw:inline-block tw:size-2.5 tw:rounded-full" style={{ background: pillarColor(pillar.value) }} aria-hidden="true" />
                  {pillar.label}
                </h2>
                <table className="tw:w-full tw:border-collapse">
                  <thead className="tw:sr-only">
                    <tr>
                      <th>No.</th>
                      <th>Check</th>
                      <th>Score</th>
                      <th>Photos</th>
                      <th>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((answer) => {
                      return (
                        <EntryRow
                          key={answer.id}
                          answer={answer}
                          number={numbers.get(answer.id) ?? 0}
                          photos={photosByAnswer.get(answer.id) ?? []}
                          photoThreshold={audit.template_rules.photo_threshold}
                          editable={editable}
                          missing={showProblems && unanswered.has(answer.id)}
                          needsPhoto={needPhoto.has(answer.id) && photoNeeded({ id: answer.id, score: answer.score, isNotApplicable: answer.is_not_applicable, photoRule: answer.photo_rule.value }, audit.template_rules.photo_threshold)}
                          registerScore={registerScore}
                          onScoreKey={onScoreKey}
                          onPhotoNumbers={onPhotoNumbers}
                          onRemark={(a, remark) => void actions.save(a, { remark })}
                          onDropPhoto={onDropPhoto}
                          onOpenPhoto={setOpenPhoto}
                          fixCount={audit.fixes.filter((fix) => fix.answer_id === answer.id).length}
                          onRaiseFix={audit.capabilities.can_raise_fix ? (a) => setFixFor(a.id) : undefined}
                        />
                      );
                    })}
                  </tbody>
                </table>
              </section>
            ) : null,
          )}
        </div>
        <div className="tw:sticky tw:top-4">
          <PhotoTray
            photos={audit.photos.filter((photo) => photo.kind.value !== 'after')}
            disabled={!editable}
            selectedId={openPhoto?.id ?? null}
            onFiles={(files) => uploads.add(files)}
            onSelect={setOpenPhoto}
            onUnassign={(photoId) => void actions.assignPhotos([{ photoId, answerId: null }])}
          />
          {audit.template_rules.is_overview_photo_required && !audit.photos.some((p) => p.kind.value === 'overview') && (
            <p className="tw:mt-3 tw:flex tw:items-center tw:gap-1.5 tw:text-xs tw:text-text-secondary">
              <Camera className="tw:size-icon-sm" aria-hidden="true" /> Open a photo and mark it as the overview.
            </p>
          )}
        </div>
      </div>

      <SubmitBar blockers={actions.blockers} preview={actions.preview} submitting={actions.submitting} canSubmit={editable} uploads={uploads.items} onRetryUpload={uploads.retry} onDismissUpload={uploads.dismiss} onSubmit={submit} onShowProblems={goToProblem} />
      <PhotoDialog photo={openPhoto ? (audit.photos.find((p) => p.id === openPhoto.id) ?? null) : null} answers={answers} editable={editable} onClose={() => setOpenPhoto(null)} />
      {fixFor !== null && <RaiseFixModal auditId={audit.id} answers={answers} answerId={fixFor} numbers={numbers} onClose={() => setFixFor(null)} />}
    </div>
  );
}

