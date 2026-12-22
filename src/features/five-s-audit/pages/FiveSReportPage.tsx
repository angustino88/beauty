import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import { ArrowLeft, Check, Printer, Undo2, Wrench } from 'lucide-react';
import { Input, Modal } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import type { FiveSPhotoRead, FiveSReviewDecisionEnum } from '@/shared/api/generated/api';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { formatDate } from '@/shared/utils/formatDate';
import { useGetFiveSReportQuery, useGetFiveSTrendQuery, useReviewFiveSAuditMutation } from '../api';
import { AuditPageState } from '../components/AuditPageState';
import { AuditStatusBadge, BandBadge, FixStatusBadge } from '../components/FiveSBadges';
import { PhotoDialog } from '../components/PhotoDialog';
import { PhotoThumb } from '../components/PhotoThumb';
import { RaiseFixModal } from '../components/RaiseFixModal';
import { SentBackAlert } from '../components/SentBackAlert';
import { PillarBars, ScoreRadar, ScoreTrend } from '../components/ScoreCharts';
import { checkNumbers, groupByPillar, pillarColor } from '../utils/pillars';
import { PrintArea } from '../components/PrintArea';
import { auditPath, FIVE_S_HOME } from '../utils/paths';
import { LOW_SCORE } from '../utils/scoring';
import { auditSubtitle } from '../utils/targets';

function userName(user: { display_name?: string | null; username: string } | null | undefined) {
  return user ? user.display_name || user.username : '';
}

/** Approve, or send back once with a reason (I4). The reviewer cannot be the auditor (I5); the server checks both. */
function ReviewDialog({ auditId, decision, onClose }: { auditId: number; decision: FiveSReviewDecisionEnum | null; onClose: () => void }) {
  const [review, state] = useReviewFiveSAuditMutation();
  const [comment, setComment] = useState('');
  if (!decision) return null;
  const isReturn = decision === 'return';
  const send = async () => {
    try {
      await review({ id: auditId, body: { decision, comment } }).unwrap();
      notify.success(isReturn ? 'Audit sent back to the auditor' : 'Audit approved');
      onClose();
    } catch (error) {
      notify.error('The review was not saved', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };
  return (
    <Modal
      open
      title={isReturn ? 'Send this audit back?' : 'Approve this audit?'}
      onCancel={onClose}
      footer={
        <div className="tw:flex tw:justify-end tw:gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={state.isLoading || (isReturn && !comment.trim())} onClick={send}>
            {isReturn ? 'Send back' : 'Approve'}
          </Button>
        </div>
      }
    >
      <div className="tw:flex tw:flex-col tw:gap-2 tw:text-sm">
        <p className="tw:m-0 tw:text-text-secondary">
          {isReturn
            ? 'The auditor gets it back to correct, and the score is cleared until they submit again. An audit can be sent back once.'
            : 'The score becomes the record for this target.'}
        </p>
        <label className="tw:flex tw:flex-col tw:gap-1">
          {isReturn ? 'What needs correcting' : 'Comment (optional)'}
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
        </label>
      </div>
    </Modal>
  );
}

/** The audit report: score and band, pillars against the last audit, every answer with its photos, and review. */
export default function FiveSReportPage() {
  const { auditId } = useParams();
  const id = auditId && /^\d+$/.test(auditId) ? Number(auditId) : undefined;
  const { data: report, isLoading, error } = useGetFiveSReportQuery(id ?? skipToken);
  const target = report?.audit.target;
  const { data: trend } = useGetFiveSTrendQuery(target ? { targetType: target.type, targetId: target.id } : skipToken);
  const [decision, setDecision] = useState<FiveSReviewDecisionEnum | null>(null);
  const [openPhoto, setOpenPhoto] = useState<FiveSPhotoRead | null>(null);
  const [fixFor, setFixFor] = useState<number | null>(null);

  if (!report || !id) return <AuditPageState isLoading={isLoading} error={error} />;
  const { audit, previous_audit: previous } = report;
  const scored = audit.total_pct !== null;
  const photosOf = (answerId: number) => audit.photos.filter((photo) => photo.answer_id === answerId && photo.kind.value !== 'after');
  const overview = audit.photos.filter((photo) => photo.kind.value === 'overview');
  const photoById = new Map(audit.photos.map((photo) => [photo.id, photo]));
  const change = scored && previous?.total_pct != null ? audit.total_pct! - previous.total_pct : null;
  const numbers = checkNumbers(audit.answers);

  return (
    <PrintArea footer={`5S audit ${audit.code} · ${audit.target.name}`} className="tw:flex tw:flex-col tw:gap-5">
      <PageHeader
        title={
          <span className="tw:inline-flex tw:items-center tw:gap-3">
            <Link to={FIVE_S_HOME} aria-label="Back to 5S audit" className="tw:inline-flex tw:text-text-secondary tw:print:hidden">
              <ArrowLeft />
            </Link>
            {audit.target.name}
            <AuditStatusBadge status={audit.status} fit />
          </span>
        }
        description={auditSubtitle(audit)}
        controls={
          <div className="tw:flex tw:gap-2 tw:print:hidden">
            {audit.capabilities.can_review && audit.status.value === 'submitted' && (
              <>
                {audit.returned_count < 1 && (
                  <Button variant="outline" onClick={() => setDecision('return')}>
                    <Undo2 />
                    Send back
                  </Button>
                )}
                <Button onClick={() => setDecision('approve')}>
                  <Check />
                  Approve
                </Button>
              </>
            )}
            {audit.status.value === 'in_progress' && audit.capabilities.can_enter && (
              <Button asChild>
                <Link to={auditPath(audit.id, audit.entry_mode.value === 'paper' ? 'enter' : 'run')}>Continue entering</Link>
              </Button>
            )}
            <Button variant="outline" onClick={() => window.print()}>
              <Printer />
              Print
            </Button>
          </div>
        }
      />

      <SentBackAlert audit={audit} />
      {audit.status.value === 'cancelled' && <InlineAlert variant="info" title="This audit was cancelled" description={audit.cancel_reason || undefined} />}

      <section className="tw:grid tw:gap-4 tw:md:grid-cols-2 tw:xl:grid-cols-[minmax(0,240px)_minmax(0,1fr)_auto]">
        <div className="tw:flex tw:flex-col tw:gap-2 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-4">
          <span className="tw:text-sm tw:text-text-secondary">Score</span>
          <span className="tw:text-display-lg tw:font-semibold tw:tabular-nums">{scored ? `${audit.total_pct}%` : '–'}</span>
          <BandBadge band={audit.band} fit />
          {audit.is_capped_by_critical && <span className="tw:text-xs tw:text-warning-fg">Capped at needs work: a safety check has a problem.</span>}
          {change !== null && (
            <span className={change >= 0 ? 'tw:text-sm tw:text-success-fg' : 'tw:text-sm tw:text-danger-fg'}>
              {change > 0 ? '+' : ''}
              {change} pts since {previous?.conducted_date ? formatDate(previous.conducted_date) : 'the last audit'}
            </span>
          )}
          <dl className="tw:m-0 tw:mt-2 tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-3 tw:gap-y-1 tw:text-sm">
            <dt className="tw:text-text-secondary">Walked on</dt>
            <dd className="tw:m-0">{audit.conducted_date ? formatDate(audit.conducted_date) : '–'}</dd>
            <dt className="tw:text-text-secondary">Auditor</dt>
            <dd className="tw:m-0">{userName(audit.auditor)}</dd>
            {audit.reviewer && audit.status.value === 'reviewed' && (
              <>
                <dt className="tw:text-text-secondary">Approved by</dt>
                <dd className="tw:m-0">{userName(audit.reviewer)}</dd>
              </>
            )}
            <dt className="tw:text-text-secondary">Entered</dt>
            <dd className="tw:m-0">
              {audit.entry_mode.label}
              {audit.submitted_by && audit.submitted_by.id !== audit.auditor.id ? ` by ${userName(audit.submitted_by)}` : ''}
            </dd>
          </dl>
        </div>
        <div className="tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-4">
          <h2 className="tw:m-0 tw:mb-3 tw:text-md tw:font-semibold">Pillars {previous && <span className="tw:text-sm tw:font-normal tw:text-text-secondary">· marker shows the last audit</span>}</h2>
          <PillarBars current={audit.pillar_pct} previous={previous?.pillar_pct} />
        </div>
        <div className="tw:flex tw:items-center tw:justify-center tw:md:col-span-2 tw:xl:col-span-1 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-4">
          <ScoreRadar current={audit.pillar_pct} previous={previous?.pillar_pct} />
        </div>
      </section>

      {trend && trend.length >= 2 && (
        <section className="tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-4">
          <h2 className="tw:m-0 tw:mb-2 tw:text-md tw:font-semibold">
            Score over time <span className="tw:text-sm tw:font-normal tw:text-text-secondary">· dashed lines mark good and poor</span>
          </h2>
          <ScoreTrend points={trend} currentId={audit.id} goodFrom={audit.template_rules.good_from} poorBelow={audit.template_rules.poor_below} />
        </section>
      )}

      {audit.review_comment && audit.status.value === 'reviewed' && (
        <InlineAlert variant="info" title={`Review comment from ${userName(audit.reviewer)}`} description={audit.review_comment} />
      )}

      {overview.length > 0 && (
        <section>
          <h2 className="tw:m-0 tw:mb-2 tw:text-md tw:font-semibold">Overview</h2>
          <div className="tw:flex tw:flex-wrap tw:gap-2">
            {overview.map((photo) => (
              <PhotoThumb key={photo.id} photo={photo} size={160} onClick={() => setOpenPhoto(photo)} />
            ))}
          </div>
        </section>
      )}

      {groupByPillar(audit.answers).map(({ pillar, items }) =>
        items.length ? (
          <section key={pillar.value} className="tw:break-inside-avoid-page">
            <h2 className="tw:m-0 tw:mb-2 tw:flex tw:items-center tw:gap-2 tw:text-md tw:font-semibold">
              <span className="tw:inline-block tw:size-2.5 tw:rounded-full" style={{ background: pillarColor(pillar.value) }} aria-hidden="true" />
              {pillar.label}
              {audit.pillar_pct?.[pillar.value as keyof typeof audit.pillar_pct] != null && (
                <span className="tw:text-sm tw:font-normal tw:tabular-nums tw:text-text-secondary">{audit.pillar_pct[pillar.value as keyof typeof audit.pillar_pct]}%</span>
              )}
            </h2>
            <ol className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:divide-y tw:divide-border tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-0">
              {items.map((answer) => {
                const number = numbers.get(answer.id) ?? 0;
                const photos = photosOf(answer.id);
                const low = !answer.is_not_applicable && answer.score !== null && answer.score <= LOW_SCORE;
                return (
                  <li key={answer.id} className="tw:flex tw:gap-3 tw:p-3">
                    <span className="tw:w-6 tw:text-right tw:text-sm tw:tabular-nums tw:text-text-secondary">{number}</span>
                    <div className="tw:flex tw:flex-1 tw:flex-col tw:gap-1">
                      <span className="tw:text-sm">
                        {answer.prompt}
                        {answer.is_critical && <span className="tw:ml-2 tw:text-xs tw:text-danger-fg">Safety</span>}
                      </span>
                      {answer.remark && <span className="tw:text-sm tw:text-text-secondary">{answer.remark}</span>}
                      {audit.capabilities.can_raise_fix && (
                        <span className="tw:print:hidden">
                          <Button variant="link" size="sm" onClick={() => setFixFor(answer.id)}>
                            <Wrench />
                            Add fix
                          </Button>
                        </span>
                      )}
                      {photos.length > 0 && (
                        <div className="tw:mt-1 tw:flex tw:flex-wrap tw:gap-2">
                          {photos.map((photo) => (
                            <PhotoThumb key={photo.id} photo={photo} size={88} onClick={() => setOpenPhoto(photo)} />
                          ))}
                        </div>
                      )}
                    </div>
                    <span className={low ? 'tw:text-md tw:font-semibold tw:tabular-nums tw:text-warning-fg' : 'tw:text-md tw:font-semibold tw:tabular-nums'}>
                      {answer.is_not_applicable ? 'N/A' : answer.score === null ? '–' : `${answer.score}/5`}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null,
      )}

      {report.before_after.length > 0 && (
        <section>
          <h2 className="tw:m-0 tw:mb-2 tw:text-md tw:font-semibold">Before and after</h2>
          <div className="tw:grid tw:gap-3 tw:md:grid-cols-2">
            {report.before_after.map((pair) => (
              <div key={pair.fix.id} className="tw:flex tw:flex-col tw:gap-2 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-3">
                <span className="tw:text-sm tw:font-medium">{pair.fix.title}</span>
                <div className="tw:flex tw:gap-2">
                  {[...pair.before_photo_ids, ...pair.after_photo_ids].map((photoId) => {
                    const photo = photoById.get(photoId);
                    return photo ? <PhotoThumb key={photoId} photo={photo} size={120} onClick={() => setOpenPhoto(photo)} /> : null;
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {audit.fixes.length > 0 && (
        <section>
          <h2 className="tw:m-0 tw:mb-2 tw:text-md tw:font-semibold">Fixes</h2>
          <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0 tw:text-sm">
            {audit.fixes.map((fix) => (
              <li key={fix.id} className="tw:flex tw:items-center tw:gap-3">
                <Link to={`/five-s/fixes?open=${fix.id}`} className="tw:flex-1">
                  {fix.title}
                </Link>
                <span className="tw:text-text-secondary">{userName(fix.owner)}</span>
                <span className="tw:text-text-secondary">Due {formatDate(fix.due_date)}</span>
                <FixStatusBadge status={fix.status} fit />
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReviewDialog auditId={audit.id} decision={decision} onClose={() => setDecision(null)} />
      <PhotoDialog photo={openPhoto} answers={audit.answers} editable={false} onClose={() => setOpenPhoto(null)} />
      {fixFor !== null && <RaiseFixModal auditId={audit.id} answers={audit.answers} answerId={fixFor} numbers={numbers} onClose={() => setFixFor(null)} />}
    </PrintArea>
  );
}
